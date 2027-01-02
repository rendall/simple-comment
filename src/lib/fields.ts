import type { NetlifyRequest } from "./backend-utilities"
import { error400BadRequest } from "./messages"

export type QueryParameters = Pick<
  NetlifyRequest,
  "queryStringParameters" | "multiValueQueryStringParameters"
>

// Validate both Netlify representations before applying any selection.
// A resource supplies its own complete, explicit list of selectable names.
export const parseFields = <T extends string>(
  { queryStringParameters, multiValueQueryStringParameters }: QueryParameters,
  names: readonly T[],
  otherKeys: readonly string[] = []
) => {
  const params = queryStringParameters ?? {}
  if (
    Object.keys(params).some(
      key => key !== "fields" && !otherKeys.includes(key)
    ) ||
    Object.entries(multiValueQueryStringParameters ?? {}).some(
      ([key, values]) => values?.length !== 1 || values[0] !== params[key]
    )
  )
    throw error400BadRequest
  if (params.fields === undefined) return
  const fields = params.fields.split(",")
  if (
    !fields.every((field): field is T => names.some(name => name === field)) ||
    new Set(fields).size !== fields.length
  )
    throw error400BadRequest
  return fields
}
