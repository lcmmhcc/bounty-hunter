import { useEffect } from "react";
import TurnGame from "./components/TurnGame";
import { finishGoogleLogin, zkLoginConfigured } from "./auth/zklogin";

export default function App() {
  useEffect(() => {
    if (!zkLoginConfigured) return;
    if (window.location.pathname !== "/auth") return;
    finishGoogleLogin()
      .then(() => window.location.replace("/"))
      .catch((error) => console.error("zkLogin callback failed", error));
  }, []);

  return <TurnGame />;
}
