import { MessageCircle } from 'lucide-react';

const WHATSAPP_URL = 'https://wa.me/212600000000';

export default function WhatsAppFloat() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Support"
      className="group fixed bottom-5 start-5 z-40 inline-flex items-center justify-center rounded-full bg-secondary hover:bg-[#164232] text-on-secondary shadow-lg hover:shadow-xl ring-1 ring-white/15 h-12 min-w-12 px-3.5 hover:pe-4 focus-visible:pe-4 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
    >
      <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline overflow-hidden whitespace-nowrap text-label-md font-semibold max-w-0 opacity-0 group-hover:max-w-[160px] group-hover:opacity-100 group-hover:ms-2 group-focus-visible:max-w-[160px] group-focus-visible:opacity-100 group-focus-visible:ms-2 transition-all duration-200">
        WhatsApp Support
      </span>
    </a>
  );
}
