import type { components, paths } from "./schema"

// Alias cortos sobre los tipos generados desde OpenAPI (schema.d.ts). No se escriben a mano:
// si cambia el contrato del backend, se regenera schema.d.ts con `npm run api:types`.
type Schemas = components["schemas"]

export type Disc = Schemas["DiscResponse"]
export type DiscRelated = Schemas["DiscRelatedResponse"]
export type DiscRequest = Schemas["DiscRequest"]
export type DiscPage = Schemas["PagedResponseOfDiscResponse"]
export type MetadataResult = Schemas["MetadataResult"]
export type ImportPreview = Schemas["ImportPreviewResponse"]
export type ImportResult = Schemas["ImportResultResponse"]
export type DiscStatus = Schemas["DiscStatus"]
// La API admite null ("sin prioridad", propio de los discos Owned); aquí solo los valores reales.
export type WishPriority = NonNullable<Schemas["WishPriority"]>
export type AcquireRequest = Schemas["AcquireRequest"]
export type Stats = Schemas["StatsResponse"]
export type CurrentUser = Schemas["MeResponse"]
export type DiscFormat = Schemas["DiscFormat"]
export type DiscCondition = Schemas["DiscCondition"]

// Parámetros de consulta del listado (tal y como los nombra el OpenAPI generado).
export type DiscListQuery = NonNullable<paths["/api/discs"]["get"]["parameters"]["query"]>

// Los enums salen tipados como uniones; listamos los valores para poder iterarlos en la UI.
export const DISC_FORMATS = ["Vinyl", "CD", "Cassette", "Digital", "Other"] as const satisfies readonly DiscFormat[]
export const DISC_STATUSES = ["Owned", "Wanted"] as const satisfies readonly DiscStatus[]
export const WISH_PRIORITIES = ["High", "Medium", "Low"] as const satisfies readonly WishPriority[]
export const DISC_CONDITIONS = ["New", "Used"] as const satisfies readonly DiscCondition[]
