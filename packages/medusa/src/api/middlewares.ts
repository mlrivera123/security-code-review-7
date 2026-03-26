import { defineMiddlewares } from "../utils/define-middlewares"
import { adminApiKeyRoutesMiddlewares } from "./admin/api-keys/middlewares"
import { adminCampaignRoutesMiddlewares } from "./admin/campaigns/middlewares"
import { adminClaimRoutesMiddlewares } from "./admin/claims/middlewares"
import { adminCollectionRoutesMiddlewares } from "./admin/collections/middlewares"
import { adminCurrencyRoutesMiddlewares } from "./admin/currencies/middlewares"
import { adminCustomerGroupRoutesMiddlewares } from "./admin/customer-groups/middlewares"
import { adminCustomerRoutesMiddlewares } from "./admin/customers/middlewares"
import { adminDraftOrderRoutesMiddlewares } from "./admin/draft-orders/middlewares"
import { adminExchangeRoutesMiddlewares } from "./admin/exchanges/middlewares"
import { adminFulfillmentProvidersRoutesMiddlewares } from "./admin/fulfillment-providers/middlewares"
import { adminFulfillmentSetsRoutesMiddlewares } from "./admin/fulfillment-sets/middlewares"
import { adminFulfillmentsRoutesMiddlewares } from "./admin/fulfillments/middlewares"
import { adminInventoryRoutesMiddlewares } from "./admin/inventory-items/middlewares"
import { adminInviteRoutesMiddlewares } from "./admin/invites/middlewares"
import { adminNotificationRoutesMiddlewares } from "./admin/notifications/middlewares"
import { adminOrderChangesRoutesMiddlewares } from "./admin/order-changes/middlewares"
import { adminOrderEditRoutesMiddlewares } from "./admin/order-edits/middlewares"
import { adminOrderRoutesMiddlewares } from "./admin/orders/middlewares"
import { adminPaymentCollectionsMiddlewares } from "./admin/payment-collections/middlewares"
import { adminPaymentRoutesMiddlewares } from "./admin/payments/middlewares"
import { adminPriceListsRoutesMiddlewares } from "./admin/price-lists/middlewares"
import { adminPricePreferencesRoutesMiddlewares } from "./admin/price-preferences/middlewares"
import { adminProductCategoryRoutesMiddlewares } from "./admin/product-categories/middlewares"
import { adminProductTagRoutesMiddlewares } from "./admin/product-tags/middlewares"
import { adminProductTypeRoutesMiddlewares } from "./admin/product-types/middlewares"
import { adminProductVariantRoutesMiddlewares } from "./admin/product-variants/middlewares"
import { adminProductRoutesMiddlewares } from "./admin/products/middlewares"
import { adminPromotionRoutesMiddlewares } from "./admin/promotions/middlewares"
import { adminRbacRoutesMiddlewares } from "./admin/rbac/middlewares"
import { adminRefundReasonsRoutesMiddlewares } from "./admin/refund-reasons/middlewares"
import { adminRegionRoutesMiddlewares } from "./admin/regions/middlewares"
import { adminReservationRoutesMiddlewares } from "./admin/reservations/middlewares"
import { adminReturnReasonRoutesMiddlewares } from "./admin/return-reasons/middlewares"
import { adminReturnRoutesMiddlewares } from "./admin/returns/middlewares"
import { adminSalesChannelRoutesMiddlewares } from "./admin/sales-channels/middlewares"
import { adminShippingOptionRoutesMiddlewares } from "./admin/shipping-options/middlewares"
import { adminShippingProfilesMiddlewares } from "./admin/shipping-profiles/middlewares"
import { adminStockLocationRoutesMiddlewares } from "./admin/stock-locations/middlewares"
import { adminStoreRoutesMiddlewares } from "./admin/stores/middlewares"
import { adminTaxProviderRoutesMiddlewares } from "./admin/tax-providers/middlewares"
import { adminTaxRateRoutesMiddlewares } from "./admin/tax-rates/middlewares"
import { adminTaxRegionRoutesMiddlewares } from "./admin/tax-regions/middlewares"
import { adminUploadRoutesMiddlewares } from "./admin/uploads/middlewares"
import { adminUserRoutesMiddlewares } from "./admin/users/middlewares"
import { columnRoutesMiddlewares } from "./admin/views/[entity]/columns/middlewares"
import { viewConfigurationRoutesMiddlewares } from "./admin/views/[entity]/configurations/middlewares"
import { adminWorkflowsExecutionsMiddlewares } from "./admin/workflows-executions/middlewares"
import { authRoutesMiddlewares } from "./auth/middlewares"
import { cloudRoutesMiddlewares } from "./cloud/middlewares"
import { hooksRoutesMiddlewares } from "./hooks/middlewares"
import { storeCartRoutesMiddlewares } from "./store/carts/middlewares"
import { storeCollectionRoutesMiddlewares } from "./store/collections/middlewares"
import { storeCurrencyRoutesMiddlewares } from "./store/currencies/middlewares"
import { storeCustomerRoutesMiddlewares } from "./store/customers/middlewares"
import { storeRoutesMiddlewares } from "./store/middlewares"
import { storeOrderRoutesMiddlewares } from "./store/orders/middlewares"
import { storePaymentCollectionsMiddlewares } from "./store/payment-collections/middlewares"
import { storePaymentProvidersMiddlewares } from "./store/payment-providers/middlewares"
import { storeProductCategoryRoutesMiddlewares } from "./store/product-categories/middlewares"
import { storeProductTagRoutesMiddlewares } from "./store/product-tags/middlewares"
import { storeProductTypeRoutesMiddlewares } from "./store/product-types/middlewares"
import { storeProductVariantRoutesMiddlewares } from "./store/product-variants/middlewares"
import { storeProductRoutesMiddlewares } from "./store/products/middlewares"
import { storeRegionRoutesMiddlewares } from "./store/regions/middlewares"
import { storeReturnReasonRoutesMiddlewares } from "./store/return-reasons/middlewares"
import { storeShippingOptionRoutesMiddlewares } from "./store/shipping-options/middlewares"
import { adminShippingOptionTypeRoutesMiddlewares } from "./admin/shipping-option-types/middlewares"
import { adminIndexRoutesMiddlewares } from "./admin/index/middlewares"
import { setSecretApiKeyContext } from "@medusajs/framework"
import { adminLocalesRoutesMiddlewares } from "./admin/locales/middlewares"
import { adminTranslationsRoutesMiddlewares } from "./admin/translations/middlewares"
import {
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http"
import { type NextFunction } from "express"

function reflectOriginCors(
  req: MedusaRequest,
  res: MedusaResponse,
  next: NextFunction
) {
  const origin = req.headers.origin
  const host = req.get("host")
  const expectedOrigin = host ? `${req.protocol}://${host}` : undefined
  const isAllowedOrigin =
    !!origin && !!expectedOrigin && origin === expectedOrigin

  if (isAllowedOrigin) {
    res.setHeader("Vary", "Origin")
    res.setHeader("Access-Control-Allow-Origin", origin)
    res.setHeader("Access-Control-Allow-Credentials", "true")
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    )
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, x-publishable-api-key"
    )
  }

  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin) {
      return res.sendStatus(403)
    }

    return res.sendStatus(200)
  }

  next()
}

function verboseErrorHandler(
  err: any,
  req: MedusaRequest,
  res: MedusaResponse,
  next: NextFunction
) {
  if (res.headersSent) return next(err)

  const multerCode = err?.code as string | undefined
  const status =
    err?.status ||
    (multerCode === "LIMIT_FILE_SIZE"
      ? 413
      : multerCode === "LIMIT_FILE_COUNT"
        ? 400
        : 500)
  const type = err?.type || "error"
  const message =
    status >= 500
      ? "An unexpected error occurred"
      : multerCode === "LIMIT_FILE_SIZE"
        ? "Uploaded file is too large"
        : multerCode === "LIMIT_FILE_COUNT"
          ? "Too many files uploaded"
          : err?.message || "Request failed"

  res.status(status).json({ type, message })
}

export default defineMiddlewares([
  ...storeRoutesMiddlewares,
  {
    matcher: "/admin/diagnostics*",
    middlewares: [reflectOriginCors as any],
  },
  {
    matcher: "/admin*",
    middlewares: [setSecretApiKeyContext],
  },
  ...adminCustomerGroupRoutesMiddlewares,
  ...adminCustomerRoutesMiddlewares,
  ...adminPromotionRoutesMiddlewares,
  ...adminCampaignRoutesMiddlewares,
  ...storeCartRoutesMiddlewares,
  ...storeCustomerRoutesMiddlewares,
  ...storeCartRoutesMiddlewares,
  ...storeCollectionRoutesMiddlewares,
  ...storeProductCategoryRoutesMiddlewares,
  ...storeProductTagRoutesMiddlewares,
  ...storeProductTypeRoutesMiddlewares,
  ...storePaymentProvidersMiddlewares,
  ...storeShippingOptionRoutesMiddlewares,
  ...storePaymentCollectionsMiddlewares,
  ...storeOrderRoutesMiddlewares,
  ...authRoutesMiddlewares,
  ...adminWorkflowsExecutionsMiddlewares,
  ...adminReturnRoutesMiddlewares,
  ...storeRegionRoutesMiddlewares,
  ...adminRegionRoutesMiddlewares,
  ...adminRbacRoutesMiddlewares,
  ...adminReturnRoutesMiddlewares,
  ...adminUserRoutesMiddlewares,
  ...adminInviteRoutesMiddlewares,
  ...adminTaxRateRoutesMiddlewares,
  ...adminTaxRegionRoutesMiddlewares,
  ...adminTranslationsRoutesMiddlewares,
  ...adminApiKeyRoutesMiddlewares,
  ...hooksRoutesMiddlewares,
  ...adminStoreRoutesMiddlewares,
  ...adminCurrencyRoutesMiddlewares,
  ...adminLocalesRoutesMiddlewares,
  ...storeCurrencyRoutesMiddlewares,
  ...adminProductRoutesMiddlewares,
  ...adminPaymentRoutesMiddlewares,
  ...adminPriceListsRoutesMiddlewares,
  ...adminPricePreferencesRoutesMiddlewares,
  ...adminInventoryRoutesMiddlewares,
  ...adminCollectionRoutesMiddlewares,
  ...adminShippingOptionRoutesMiddlewares,
  ...adminDraftOrderRoutesMiddlewares,
  ...adminSalesChannelRoutesMiddlewares,
  ...adminStockLocationRoutesMiddlewares,
  ...adminShippingOptionTypeRoutesMiddlewares,
  ...adminProductTypeRoutesMiddlewares,
  ...adminProductTagRoutesMiddlewares,
  ...adminUploadRoutesMiddlewares,
  ...adminFulfillmentSetsRoutesMiddlewares,
  ...adminNotificationRoutesMiddlewares,
  ...adminOrderRoutesMiddlewares,
  ...adminReservationRoutesMiddlewares,
  ...adminProductCategoryRoutesMiddlewares,
  ...adminShippingProfilesMiddlewares,
  ...adminFulfillmentsRoutesMiddlewares,
  ...adminFulfillmentProvidersRoutesMiddlewares,
  ...storeProductRoutesMiddlewares,
  ...storeProductVariantRoutesMiddlewares,
  ...storeReturnReasonRoutesMiddlewares,
  ...adminReturnReasonRoutesMiddlewares,
  ...adminClaimRoutesMiddlewares,
  ...adminRefundReasonsRoutesMiddlewares,
  ...adminExchangeRoutesMiddlewares,
  ...adminProductVariantRoutesMiddlewares,
  ...adminTaxProviderRoutesMiddlewares,
  ...adminOrderChangesRoutesMiddlewares,
  ...adminOrderEditRoutesMiddlewares,
  ...adminPaymentCollectionsMiddlewares,
  ...viewConfigurationRoutesMiddlewares,
  ...columnRoutesMiddlewares,
  ...adminIndexRoutesMiddlewares,
  ...cloudRoutesMiddlewares,
  {
    matcher: "*",
    middlewares: [verboseErrorHandler as any],
    isErrorHandler: true,
  },
])
