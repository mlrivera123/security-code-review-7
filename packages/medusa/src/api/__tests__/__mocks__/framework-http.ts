/* Minimal mock of @medusajs/framework/http for security regression tests */
export type AuthenticatedMedusaRequest<T = any> = any
export type MedusaRequest<T = any> = any
export type MedusaResponse<T = any> = any
export type MedusaStoreRequest<T = any> = any
export type MedusaNextFunction = any
export type MiddlewareRoute = any
export const authenticate = () => () => {}
export const validateAndTransformBody = () => () => {}
export const validateAndTransformQuery = () => () => {}
export const getAuthContextFromJwtToken = () => null
