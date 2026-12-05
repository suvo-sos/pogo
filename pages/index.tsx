import * as React from "react";
import { useRouter } from "next/router";

// Static export, so no server-side redirect — send / to /home on the client.
export default function IndexPage() {
  const router = useRouter();
  React.useEffect(() => {
    router.replace("/home");
  }, [router]);
  return null;
}
