import { useEffect, useState } from "react";
import { Minimize2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function FullscreenControl() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const controls = window.ams?.window;

  useEffect(() => {
    if (!controls) return;

    let active = true;
    void controls.isFullScreen().then(
      (value) => {
        if (active) setIsFullscreen(value);
      },
      (error: unknown) => {
        console.error("Could not read fullscreen state.", error);
        toast.error("Could not check whether the app is fullscreen.");
      },
    );

    return () => {
      active = false;
    };
  }, [controls]);

  const exitFullscreen = async () => {
    if (!controls) return;
    try {
      await controls.exitFullscreen();
      setIsFullscreen(false);
    } catch (error) {
      console.error("Could not exit fullscreen.", error);
      toast.error("Could not exit fullscreen.");
    }
  };

  if (!controls || !isFullscreen) return null;

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="fixed right-4 top-3 z-50 bg-background"
      aria-label="Exit fullscreen"
      onClick={() => void exitFullscreen()}
    >
      <Minimize2 /> Exit fullscreen
    </Button>
  );
}
