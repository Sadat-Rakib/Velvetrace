export {
  VelvetraceClient,
  API_VERSION,
  DEFAULT_BASE_URL,
  API_KEY_HEADER,
  type VelvetraceClientOptions,
  type RequestOptions,
  type FetchLike,
} from "./client.js";
export {
  VelvetraceApiError,
  isVelvetraceApiError,
  type VelvetraceApiErrorBody,
} from "./errors.js";
export {
  operations,
  type HttpMethod,
  type OperationDefinition,
  type OperationId,
  type OperationInput,
  type OperationOutput,
  type Schemas,
  type components,
  type paths,
  type OperationTypes,
} from "./operations.js";
