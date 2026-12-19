import { useState } from "react";
import type { FormEvent } from "react";
import { LockKeyhole } from "lucide-react";

import mascot from "@/assets/cinna-crown.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/data/store";
import { DEFAULT_PASSWORD } from "@/data/types";

function Cloud({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`absolute rounded-full bg-card/80 blur-[1px] ${className}`} />
  );
}

export function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-sky">
      <img src={mascot} alt="" className="h-32 w-auto" />
      <p className="text-xl font-bold text-primary">Opening AMS Apartment…</p>
    </div>
  );
}

export function LockScreen() {
  const { data, unlock } = useStore();
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!unlock(password)) {
      setWrong(true);
      setPassword("");
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-sky px-4">
      <Cloud className="left-[6%] top-[14%] h-20 w-56" />
      <Cloud className="right-[8%] top-[22%] h-16 w-44" />
      <Cloud className="bottom-[12%] left-[14%] h-24 w-72" />
      <Cloud className="bottom-[18%] right-[10%] h-20 w-60" />

      <form
        onSubmit={submit}
        className="relative w-full max-w-md rounded-3xl border bg-card px-8 pb-8 pt-6 text-center shadow-soft"
      >
        <img src={mascot} alt="" className="mx-auto h-36 w-auto" />
        <h1 className="mt-2 text-3xl font-extrabold text-primary">{data.settings.businessName}</h1>
        <p className="text-lg text-muted-foreground">Rent and utility billing</p>

        <div className="mt-6 grid gap-2 text-left">
          <Label htmlFor="lock-password">Password</Label>
          <Input
            id="lock-password"
            type="password"
            autoFocus
            autoComplete="off"
            value={password}
            className="h-14 text-center text-2xl tracking-[0.4em]"
            aria-invalid={wrong ? true : undefined}
            onChange={(e) => {
              setPassword(e.target.value);
              setWrong(false);
            }}
          />
          {wrong ? (
            <p role="alert" className="text-base font-semibold text-destructive">
              That password is not right. Please try again.
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="mt-4 w-full">
          <LockKeyhole /> Open
        </Button>

        {data.settings.password === DEFAULT_PASSWORD ? (
          <p className="mt-4 rounded-lg bg-warning px-3 py-2 text-sm font-semibold text-warning-foreground">
            Default password is 1111. Please change it.
          </p>
        ) : null}
      </form>
    </main>
  );
}
