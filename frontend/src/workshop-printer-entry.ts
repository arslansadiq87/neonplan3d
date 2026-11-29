import "./workshop-printer-manager.ts";
import { printerDisplay, workshopPrinterWatched } from "./workshop-printer-config.ts";
if (typeof window !== "undefined") {
  window.__tpWorkshopPrinterDisplay = printerDisplay;
  window.__tpWorkshopPrinterWatched = workshopPrinterWatched;
}
