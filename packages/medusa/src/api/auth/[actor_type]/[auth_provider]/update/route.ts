import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { IAuthModuleService } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { UpdateProviderRequestType } from "../../../validators"

export const POST = async (
  req: AuthenticatedMedusaRequest<UpdateProviderRequestType>,
  res: MedusaResponse
) => {
  const { auth_provider } = req.params

  const authService = req.scope.resolve<IAuthModuleService>(Modules.AUTH)

  // validatedBody has been filtered by UpdateProviderRequest to reject
  // privileged fields (entity_id, auth_identity_id, provider_metadata, ...).
  // entity_id is always set server-side from the validated token.
  const updateData = {
    ...req.validatedBody,
    entity_id: req.auth_context.actor_id,
  }

  const { authIdentity, success, error } = await authService.updateProvider(
    auth_provider,
    updateData
  )

  if (success && authIdentity) {
    return res.status(200).json({ success: true })
  }

  throw new MedusaError(MedusaError.Types.UNAUTHORIZED, error || "Unauthorized")
}
