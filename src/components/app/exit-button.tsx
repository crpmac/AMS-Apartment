import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ExitButton() {
  const controls = window.ams?.window;

  const exitApp = async () => {
    if (!controls) return;
    try {
      await controls.quit();
    } catch (error) {
      console.error("Could not exit the app.", error);
      toast.error("Could not exit the app.");
    }
  };

  if (!controls) return null;

  return (
    <Button
      type="button"
      size="sm"
      variant="destructive"
      className="fixed right-4 top-3 z-50"
      aria-label="Exit application"
      onClick={() => void exitApp()}
    >
      <LogOut /> EXIT
    </Button>
  );
}
