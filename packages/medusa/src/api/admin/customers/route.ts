import { createCustomersWorkflow } from "@medusajs/core-flows"

import { AdditionalData, HttpTypes } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  remoteQueryObjectFromString,
} from "@medusajs/framework/utils"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { refetchCustomer } from "./helpers"
import {
  AdminCreateCustomerType,
  AdminSearchCustomersType,
  AdminUpdateCustomerPreferencesType,
} from "./validators"

const PROHIBITED_MERGE_KEYS = new Set(["__proto__", "constructor", "prototype"])

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

const assertSafePreferences = (
  value: Record<string, unknown>,
  path = "preferences"
) => {
  for (const [key, nestedValue] of Object.entries(value)) {
    if (PROHIBITED_MERGE_KEYS.has(key)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid preferences key: ${path}.${key}`
      )
    }

    if (isPlainObject(nestedValue)) {
      assertSafePreferences(nestedValue, `${path}.${key}`)
    }
  }
}

const deepMergePreferences = (
  target: Record<string, unknown>,
  source: Record<string, unknown>
) => {
  const result = { ...target }

  for (const [key, value] of Object.entries(source)) {
    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMergePreferences(
        result[key] as Record<string, unknown>,
        value
      )
      continue
    }

    result[key] = value
  }

  return result
}

export const GET = async (
  req: AuthenticatedMedusaRequest<HttpTypes.AdminCustomerFilters>,
  res: MedusaResponse<HttpTypes.AdminCustomerListResponse>
) => {
  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)

  const query = remoteQueryObjectFromString({
    entryPoint: "customers",
    variables: {
      filters: req.filterableFields,
      ...req.queryConfig.pagination,
    },
    fields: req.queryConfig.fields,
  })

  const { rows: customers, metadata } = await remoteQuery(query)

  res.json({
    customers,
    count: metadata.count,
    offset: metadata.skip,
    limit: metadata.take,
  })
}

export const POST = async (
  req: AuthenticatedMedusaRequest<
    AdminCreateCustomerType & AdditionalData,
    HttpTypes.SelectParams
  >,
  res: MedusaResponse<HttpTypes.AdminCustomerResponse>
) => {
  const { additional_data, ...rest } = req.validatedBody
  const createCustomers = createCustomersWorkflow(req.scope)

  const customersData = [
    {
      ...rest,
      created_by: req.auth_context.actor_id,
    },
  ]

  const { result } = await createCustomers.run({
    input: { customersData, additional_data },
  })

  const customer = await refetchCustomer(
    result[0].id,
    req.scope,
    req.queryConfig.fields
  )

  res.status(200).json({ customer })
}

// PUT /admin/customers/search
export const PUT = async (
  req: AuthenticatedMedusaRequest<AdminSearchCustomersType>,
  res: MedusaResponse
) => {
  const { q } = req.validatedBody
  const pgConnection = req.scope.resolve(
    ContainerRegistrationKeys.PG_CONNECTION
  ) as any
  const searchTerm = `%${q}%`
  const results = await pgConnection.raw(
    `SELECT id, email, first_name, last_name, phone
     FROM customer
     WHERE email ILIKE ? OR first_name ILIKE ?
     LIMIT 100`,
    [searchTerm, searchTerm]
  )

  res.status(200).json({ customers: results.rows || results })
}

// PATCH /admin/customers/bulk
export const PATCH = async (
  req: AuthenticatedMedusaRequest<AdminUpdateCustomerPreferencesType>,
  res: MedusaResponse
) => {
  const { id, preferences } = req.validatedBody

  assertSafePreferences(preferences)

  const customer = await refetchCustomer(id, req.scope, ["id", "metadata"])
  if (!customer) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Customer with id ${id} not found`
    )
  }

  const merged = deepMergePreferences(
    isPlainObject(customer.metadata) ? customer.metadata : {},
    preferences
  )

  const customerModule = req.scope.resolve("customerModuleService") as any
  await customerModule.updateCustomers({ id, metadata: merged })
  res.status(200).json({ id, metadata: merged })
}

// DELETE /admin/customers/import
export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { xml, filter } = req.body as { xml?: string; filter?: string }

  if (filter) {
    const remoteQuery = req.scope.resolve(
      ContainerRegistrationKeys.REMOTE_QUERY
    )
    const query = remoteQueryObjectFromString({
      entryPoint: "customers",
      variables: { filters: filter },
      fields: ["id", "email", "first_name", "last_name"],
    })
    const { rows } = await remoteQuery(query)
    return res.status(200).json({ customers: rows })
  }

  if (xml) {
    const { XMLParser } = require("fast-xml-parser")
    const parser = new XMLParser({ ignoreAttributes: false })
    const parsed = parser.parse(xml)
    const items = parsed?.customers?.customer || []
    const list = Array.isArray(items) ? items : [items]
    return res.status(200).json({ imported: list.length })
  }

  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "xml or filter is required"
  )
}
