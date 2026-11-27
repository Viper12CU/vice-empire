/// <reference types="vite/client" />

interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string }; start_param?: string };
  ready: () => void;
  expand: () => void;
  themeParams?: Record<string, string>;
}
interface Window {
  Telegram?: { WebApp?: TelegramWebApp };
}
