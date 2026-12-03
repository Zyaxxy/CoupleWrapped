import { useState } from "react";
import { AppleLogo, InstagramLogo, WhatsappLogo } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PixelSticker } from "@/components/y2k/PixelSticker";
import { useSound } from "@/lib/sound";

interface PlatformGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "whatsapp" | "instagram" | "imessage";
}

export function PlatformGuideModal({
  open,
  onOpenChange,
  initialTab = "whatsapp",
}: PlatformGuideModalProps) {
  const [tab, setTab] = useState<"whatsapp" | "instagram" | "imessage">(initialTab);
  const { playTap } = useSound();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-none border-2 border-[#16141A] bg-[#FAF6F0] text-[#16141A] shadow-[6px_6px_0px_#16141A]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight">
            <PixelSticker kind="chat" color="#FF7EB6" size={28} animateFloat={false} />
            How to Export Your Chat
          </DialogTitle>
          <DialogDescription className="font-mono-nums text-xs text-[#4C4652]">
            100% local &amp; private — your messages never leave your machine.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            playTap();
            setTab(v as "whatsapp" | "instagram" | "imessage");
          }}
          className="mt-2"
        >
          <TabsList className="grid w-full grid-cols-3 rounded-none border-2 border-[#16141A] bg-[#EFE9DF] p-1">
            <TabsTrigger
              value="whatsapp"
              className="gap-1.5 rounded-none font-mono-nums text-xs font-bold data-[state=active]:border-2 data-[state=active]:border-[#16141A] data-[state=active]:bg-[#C8F560]"
            >
              <WhatsappLogo className="h-4 w-4" weight="bold" aria-hidden />
              WhatsApp
            </TabsTrigger>
            <TabsTrigger
              value="instagram"
              className="gap-1.5 rounded-none font-mono-nums text-xs font-bold data-[state=active]:border-2 data-[state=active]:border-[#16141A] data-[state=active]:bg-[#FF7EB6]"
            >
              <InstagramLogo className="h-4 w-4" weight="bold" aria-hidden />
              Instagram
            </TabsTrigger>
            <TabsTrigger
              value="imessage"
              className="gap-1.5 rounded-none font-mono-nums text-xs font-bold data-[state=active]:border-2 data-[state=active]:border-[#16141A] data-[state=active]:bg-[#8EA8FF]"
            >
              <AppleLogo className="h-4 w-4" weight="bold" aria-hidden />
              iMessage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="whatsapp" className="mt-4 space-y-3 font-mono-nums text-xs leading-relaxed">
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open your chat with your partner on WhatsApp.</li>
              <li>Tap their name at the top → scroll down to <strong>Export Chat</strong>.</li>
              <li>Choose <strong>Without Media</strong> (fastest &amp; smallest file).</li>
              <li>Drop the saved `.zip` or `.txt` file right onto the dropper window.</li>
            </ol>
          </TabsContent>

          <TabsContent value="instagram" className="mt-4 space-y-3 font-mono-nums text-xs leading-relaxed">
            <ol className="list-decimal space-y-2 pl-5">
              <li>Go to <strong>Instagram → Accounts Center → Your information → Download your information</strong>.</li>
              <li>Select <strong>Messages</strong> only and choose <strong>JSON</strong> format.</li>
              <li>Once Instagram sends your download, drop the `.zip` or `.json` file here.</li>
              <li>Pick your partner&apos;s chat thread from your inbox list.</li>
            </ol>
          </TabsContent>

          <TabsContent value="imessage" className="mt-4 space-y-3 font-mono-nums text-xs leading-relaxed">
            <p className="text-[#4C4652]">
              Apple doesn&apos;t have an export button on iPhone, so bring your messages from Mac or a backup:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>From a Mac:</strong> Copy{" "}
                <code className="border border-[#16141A] bg-[#FFE156] px-1.5 py-0.5 text-[11px] font-bold">
                  ~/Library/Messages/chat.db
                </code>{" "}
                and drop it in—tapback reactions are included!
              </li>
              <li>
                <strong>Using iMazing:</strong> Export your thread as CSV or TXT and drop it here.
              </li>
            </ul>
          </TabsContent>
        </Tabs>

        <div className="mt-3 flex items-center gap-2.5 border-2 border-[#16141A] bg-[#C8F560] px-3 py-2.5 font-mono-nums text-xs font-bold text-[#16141A]">
          <PixelSticker kind="padlock" color="#FFE156" size={20} animateFloat={false} />
          <span>Tip: You can drop WhatsApp, Instagram, and iMessage files together!</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
