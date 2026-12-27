import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Opening } from "@/components/Opening";
import { inviteCode } from "@/lib/invite-code";

/** The link of who recommends the app. What it says is kept until a company is made. */
export default function Invited() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [isKept, setIsKept] = useState(false);
  useEffect(() => {
    void inviteCode.keep(code ?? "").finally(() => setIsKept(true));
  }, [code]);
  return isKept ? <Redirect href="/" /> : <Opening />;
}
