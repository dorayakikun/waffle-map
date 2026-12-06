export type MeshcodeError =
  | {
      readonly code: "MESHCODE_INVALID";
      readonly meshcode: string;
      readonly reason: string;
    }
  | {
      readonly code: "MESHCODE_PARSE_FAILED";
      readonly input: string;
      readonly separator: string;
    };

export type LatLngError =
  | {
      readonly code: "LATLNG_INVALID";
      readonly field: "lat" | "lng";
      readonly value: number;
      readonly reason: string;
    }
  | {
      readonly code: "LATLNG_PARSE_FAILED";
      readonly input: string;
      readonly reason: string;
    }
  | {
      readonly code: "LATLNG_FORMAT_ERROR";
      readonly field: string;
      readonly value: string;
      readonly expectedFormat: string;
    };
