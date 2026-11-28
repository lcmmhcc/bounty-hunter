import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // dapp-kit + Sui SDK are a large single dependency graph; the game ships as one screen.
    chunkSizeWarningLimit: 800,
  },
});
