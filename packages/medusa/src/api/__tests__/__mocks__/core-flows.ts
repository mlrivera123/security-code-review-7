/* Minimal mock of @medusajs/core-flows for security regression tests */
export const uploadFilesWorkflow = () => ({ run: async () => ({ result: [] }) })
export const deleteFilesWorkflow = () => ({ run: async () => ({}) })
