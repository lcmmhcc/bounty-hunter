/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUI_NETWORK?: string;
  readonly VITE_SUI_GRPC_URL?: string;
  readonly VITE_PACKAGE_ID?: string;
  readonly VITE_ORIGINAL_PACKAGE_ID?: string;
  readonly VITE_RUN_MAP_PACKAGE_ID?: string;
  readonly VITE_ENOKI_API_KEY?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_ZKLOGIN_REDIRECT_URI?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
