import { useState, useEffect, useRef, useCallback } from "react";
import JsBarcode from "jsbarcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Printer, Search, CheckSquare, Square, Minus, Plus } from "lucide-react";

interface Product {
  id: number;
  name: string;
  sku: string;
  price: string | number;
  categoryName?: string | null;
}

interface LabelConfig {
  size: "small" | "medium" | "large";
  showPrice: boolean;
  showSku: boolean;
  showName: boolean;
  storeName: string;
}

const SIZE_CONFIG = {
  small:  { label: "Small (38×25mm)",  widthPx: 144, heightPx: 96,  barcodeWidth: 1.2, barcodeHeight: 36, fontSize: 6.5, cols: 4 },
  medium: { label: "Medium (57×32mm)", widthPx: 216, heightPx: 121, barcodeWidth: 1.5, barcodeHeight: 50, fontSize: 8,   cols: 3 },
  large:  { label: "Large (90×50mm)",  widthPx: 340, heightPx: 189, barcodeWidth: 2,   barcodeHeight: 72, fontSize: 10,  cols: 2 },
};

function BarcodeLabel({ product, qty, config }: { product: Product; qty: number; config: LabelConfig }) {
  const sz = SIZE_CONFIG[config.size];

  return (
    <>
      {Array.from({ length: qty }).map((_, i) => (
        <div
          key={`${product.id}-${i}`}
          className="barcode-label"
          style={{
            width: sz.widthPx,
            height: sz.heightPx,
            border: "1px solid #ccc",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "4px 6px",
            boxSizing: "border-box",
            gap: 1,
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {config.showName && (
            <p style={{ fontSize: sz.fontSize, fontWeight: 700, lineHeight: 1.1, textAlign: "center", margin: 0, maxWidth: "100%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
              {product.name}
            </p>
          )}
          {config.storeName && (
            <p style={{ fontSize: sz.fontSize - 1, color: "#666", margin: 0, lineHeight: 1 }}>{config.storeName}</p>
          )}
          <BarcodeImage sku={product.sku} barcodeWidth={sz.barcodeWidth} barcodeHeight={sz.barcodeHeight} fontSize={sz.fontSize} />
          {config.showSku && (
            <p style={{ fontSize: sz.fontSize - 1, color: "#555", margin: 0, fontFamily: "monospace", lineHeight: 1 }}>{product.sku}</p>
          )}
          {config.showPrice && (
            <p style={{ fontSize: sz.fontSize + 1, fontWeight: 800, margin: 0, lineHeight: 1 }}>
              ₦{Number(product.price).toLocaleString("en-NG", { minimumFractionDigits: 2 })}
            </p>
          )}
        </div>
      ))}
    </>
  );
}

function BarcodeImage({ sku, barcodeWidth, barcodeHeight, fontSize }: { sku: string; barcodeWidth: number; barcodeHeight: number; fontSize: number }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, sku, {
        format: "CODE128",
        width: barcodeWidth,
        height: barcodeHeight,
        displayValue: true,
        font: "monospace",
        fontSize: Math.round(fontSize * 1.5),
        textMargin: 2,
        margin: 0,
      });
    } catch {
      // Invalid barcode value — skip silently
    }
  }, [sku, barcodeWidth, barcodeHeight, fontSize]);

  return <svg ref={ref} style={{ maxWidth: "100%" }} />;
}

interface BarcodePrinterProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  storeName?: string;
}

export function BarcodePrinter({ open, onClose, products, storeName = "" }: BarcodePrinterProps) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [config, setConfig] = useState<LabelConfig>({
    size: "medium",
    showPrice: true,
    showSku: true,
    showName: true,
    storeName,
  });
  const [previewing, setPreviewing] = useState(false);

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  const selectedCount = Object.values(selected).reduce((a, b) => a + b, 0);

  const toggle = (id: number) => {
    setSelected(prev => {
      if (prev[id]) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: 1 };
    });
  };

  const setQty = (id: number, qty: number) => {
    if (qty <= 0) {
      setSelected(prev => { const next = { ...prev }; delete next[id]; return next; });
    } else {
      setSelected(prev => ({ ...prev, [id]: Math.min(qty, 99) }));
    }
  };

  const selectAll = () => {
    const next: Record<number, number> = {};
    filtered.forEach(p => { next[p.id] = selected[p.id] ?? 1; });
    setSelected(next);
  };

  const clearAll = () => setSelected({});

  const selectedProducts = products.filter(p => selected[p.id]);

  const handlePrint = useCallback(() => {
    const sz = SIZE_CONFIG[config.size];
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return;

    // Build label HTML for each selected product × qty
    const labelsHtml = selectedProducts.flatMap(p =>
      Array.from({ length: selected[p.id] }, (_, i) => {
        // Generate barcode SVG via canvas trick
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        try {
          JsBarcode(svg, p.sku, {
            format: "CODE128",
            width: sz.barcodeWidth,
            height: sz.barcodeHeight,
            displayValue: true,
            font: "monospace",
            fontSize: Math.round(sz.fontSize * 1.5),
            textMargin: 2,
            margin: 0,
          });
        } catch {}
        const svgStr = new XMLSerializer().serializeToString(svg);
        const svgB64 = btoa(unescape(encodeURIComponent(svgStr)));

        return `<div class="label">
          ${config.showName ? `<p class="name">${p.name}</p>` : ""}
          ${config.storeName ? `<p class="store">${config.storeName}</p>` : ""}
          <img src="data:image/svg+xml;base64,${svgB64}" style="max-width:100%;display:block;margin:0 auto;" />
          ${config.showSku ? `<p class="sku">${p.sku}</p>` : ""}
          ${config.showPrice ? `<p class="price">₦${Number(p.price).toLocaleString("en-NG", { minimumFractionDigits: 2 })}</p>` : ""}
        </div>`;
      })
    ).join("");

    printWindow.document.write(`<!DOCTYPE html><html><head><title>Barcode Labels</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: white; }
  .sheet { display: flex; flex-wrap: wrap; gap: 4px; padding: 8px; }
  .label {
    width: ${sz.widthPx}px;
    height: ${sz.heightPx}px;
    border: 1px solid #bbb;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    padding: 4px 6px; gap: 1px; overflow: hidden;
    page-break-inside: avoid;
  }
  .name { font-size: ${sz.fontSize}pt; font-weight: 700; text-align: center; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .store { font-size: ${sz.fontSize - 1}pt; color: #666; }
  .sku { font-size: ${sz.fontSize - 1}pt; color: #555; font-family: monospace; }
  .price { font-size: ${sz.fontSize + 1}pt; font-weight: 800; }
  @media print {
    body { margin: 0; }
    .sheet { gap: 2px; padding: 4px; }
  }
</style></head><body>
<div class="sheet">${labelsHtml}</div>
<script>window.onload = () => { window.print(); }<\/script>
</body></html>`);
    printWindow.document.close();
  }, [selectedProducts, selected, config]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5" /> Print Barcode Labels
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left — product list */}
          <div className="w-80 flex-shrink-0 border-r flex flex-col">
            <div className="p-4 border-b space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-sm" />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <button onClick={selectAll} className="text-primary hover:underline">Select all</button>
                <span>{selectedCount} label{selectedCount !== 1 ? "s" : ""} selected</span>
                <button onClick={clearAll} className="hover:underline">Clear</button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filtered.map(p => {
                const qty = selected[p.id] ?? 0;
                const isSelected = qty > 0;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-3 px-4 py-2.5 border-b last:border-b-0 transition-colors ${isSelected ? "bg-primary/5" : "hover:bg-muted/40"}`}
                  >
                    <Checkbox checked={isSelected} onCheckedChange={() => toggle(p.id)} />
                    <div className="flex-1 min-w-0" onClick={() => toggle(p.id)} role="button">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{p.sku}</p>
                    </div>
                    {isSelected && (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button onClick={() => setQty(p.id, qty - 1)} className="w-5 h-5 rounded border flex items-center justify-center hover:bg-muted">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold w-5 text-center">{qty}</span>
                        <button onClick={() => setQty(p.id, qty + 1)} className="w-5 h-5 rounded border flex items-center justify-center hover:bg-muted">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right — settings + preview */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Settings bar */}
            <div className="p-4 border-b flex flex-wrap items-center gap-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">Label size</label>
                <Select value={config.size} onValueChange={v => setConfig(c => ({ ...c, size: v as LabelConfig["size"] }))}>
                  <SelectTrigger className="h-7 text-xs w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SIZE_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-3 text-xs">
                {[
                  { key: "showName", label: "Name" },
                  { key: "showPrice", label: "Price" },
                  { key: "showSku", label: "SKU" },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox
                      checked={config[key as keyof LabelConfig] as boolean}
                      onCheckedChange={v => setConfig(c => ({ ...c, [key]: !!v }))}
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Input
                  placeholder="Store name on label"
                  value={config.storeName}
                  onChange={e => setConfig(c => ({ ...c, storeName: e.target.value }))}
                  className="h-7 text-xs w-40"
                />
              </div>
            </div>

            {/* Preview */}
            <div className="flex-1 overflow-auto bg-muted/30 p-4">
              {selectedProducts.length === 0 ? (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                  <div className="text-center space-y-2">
                    <Printer className="w-10 h-10 mx-auto opacity-20" />
                    <p>Select products on the left to preview labels</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground px-1">{selectedCount} label{selectedCount !== 1 ? "s" : ""} — preview</p>
                  <div className="flex flex-wrap gap-1 bg-white rounded-lg p-3 border shadow-sm">
                    {selectedProducts.map(p => (
                      <BarcodeLabel key={p.id} product={p} qty={selected[p.id]} config={config} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t flex items-center justify-between flex-shrink-0">
              <p className="text-xs text-muted-foreground">
                {selectedCount} label{selectedCount !== 1 ? "s" : ""} across {selectedProducts.length} product{selectedProducts.length !== 1 ? "s" : ""}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
                <Button
                  size="sm"
                  className="gap-2"
                  disabled={selectedCount === 0}
                  onClick={handlePrint}
                >
                  <Printer className="w-4 h-4" /> Print {selectedCount > 0 ? `${selectedCount} Labels` : ""}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
