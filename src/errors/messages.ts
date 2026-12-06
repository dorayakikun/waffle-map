import type { LatLngError, MeshcodeError } from "./types";

export function formatMeshcodeError(error: MeshcodeError): string {
  switch (error.code) {
    case "MESHCODE_INVALID":
      return `Invalid mesh code "${error.meshcode}": ${error.reason}`;
    case "MESHCODE_PARSE_FAILED":
      return `Could not parse "${error.input}" using separator "${error.separator}"`;
  }
}

export function formatLatLngError(error: LatLngError): string {
  switch (error.code) {
    case "LATLNG_INVALID":
      return `Invalid ${error.field === "lat" ? "latitude" : "longitude"}: ${error.value} is out of range`;
    case "LATLNG_PARSE_FAILED":
      return `Could not parse coordinates: ${error.reason}`;
    case "LATLNG_FORMAT_ERROR":
      return `Invalid format for ${error.field}: expected ${error.expectedFormat}, got "${error.value}"`;
  }
}
