/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUI_GRAPHQL_URL?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_PACKAGE_ID?: string;
  readonly VITE_SEASON_OBJECT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
