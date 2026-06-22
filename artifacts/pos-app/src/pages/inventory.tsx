import { useState, useRef, useEffect } from "react";
import { useListProducts, useListCategories, useCreateProduct, useUpdateProduct, useDeleteProduct, getListProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Edit, Trash2, Search, AlertTriangle, Upload, FileSpreadsheet, Crown, CheckCircle, XCircle, Download, Package, Printer, SlidersHorizontal, TrendingUp, TrendingDown, Minus, Info, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/currency";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import { ProductForm, PRODUCT_FORM_DEFAULTS, type ProductFormValues } from "@/components/product-form";
import { BarcodePrinter } from "@/components/barcode-printer";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
  if (current >= total - 3) return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "...", current - 1, current, current + 1, "...", total];
}

// ----- Stock Adjustment Dialog -----
const ADJUST_REASONS = [
  { value: "physical_count", label: "Physical Count / Stock Take" },
  { value: "received_goods", label: "Received Goods (without purchase order)" },
  { value: "damaged", label: "Damaged / Expired Goods" },
  { value: "theft_loss", label: "Theft / Loss / Shrinkage" },
  { value: "return_supplier", label: "Returned to Supplier" },
  { value: "data_correction", label: "Data Correction" },
  { value: "other", label: "Other" },
];

interface AdjustProduct { id: number; name: string; sku: string; stock: number; unit: string }

function StockAdjustDialog({ product, onClose }: { product: AdjustProduct; onClose: () => void }) {
  const queryClient = useQueryClient();
  const updateProduct = useUpdateProduct();
  const [physicalCount, setPhysicalCount] = useState<string>(String(product.stock));
  const [reason, setReason] = useState("physical_count");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const physical = parseInt(physicalCount, 10);
  const isValid = !isNaN(physical) && physical >= 0;
  const diff = isValid ? physical - product.stock : 0;

  const handleSave = async () => {
    if (!isValid) return;
    setSaving(true);
    try {
      await updateProduct.mutateAsync({ id: product.id, data: { stock: physical } });
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      setDone(true);
      setTimeout(onClose, 1200);
    } catch {
      // nothing — button will re-enable
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Product info */}
      <div className="bg-muted/40 rounded-lg px-4 py-3 flex items-center justify-between">
        <div>
          <p className="font-semibold">{product.name}</p>
          <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">System stock</p>
          <p className="text-2xl font-bold">{product.stock} <span className="text-sm font-normal text-muted-foreground">{product.unit}</span></p>
        </div>
      </div>

      {/* Physical count input */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Physical count (what you actually have)</label>
        <Input
          type="number"
          min={0}
          value={physicalCount}
          onChange={e => setPhysicalCount(e.target.value)}
          className="text-lg h-12"
          autoFocus
        />
      </div>

      {/* Difference indicator */}
      {isValid && physicalCount !== "" && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium ${
          diff > 0 ? "bg-green-50 text-green-700 border border-green-200"
          : diff < 0 ? "bg-red-50 text-red-700 border border-red-200"
          : "bg-muted/40 text-muted-foreground"
        }`}>
          {diff > 0 ? <TrendingUp className="w-4 h-4" /> : diff < 0 ? <TrendingDown className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
          {diff === 0
            ? "No change — counts match"
            : diff > 0
            ? `Stock will increase by ${diff} ${product.unit}${diff !== 1 ? "s" : ""} (${product.stock} → ${physical})`
            : `Stock will decrease by ${Math.abs(diff)} ${product.unit}${Math.abs(diff) !== 1 ? "s" : ""} (${product.stock} → ${physical})`}
        </div>
      )}

      {/* Reason */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Reason for adjustment</label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ADJUST_REASONS.map(r => (
              <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-muted-foreground">Notes <span className="font-normal">(optional)</span></label>
        <Textarea
          placeholder="e.g. Counted after closing on 23 May..."
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={2}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2 justify-end">
        <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          onClick={handleSave}
          disabled={!isValid || saving || diff === 0 || done}
        >
          {done ? <><CheckCircle className="w-4 h-4 mr-2" />Saved!</>
           : saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</>
           : "Save Adjustment"}
        </Button>
      </div>
    </div>
  );
}

// ----- Price Adjust Dialog -----
interface PriceAdjustProduct { id: number; name: string; sku: string; price: number; costPrice: number }

function PriceAdjustDialog({ product, onClose }: { product: PriceAdjustProduct; onClose: () => void }) {
  const queryClient = useQueryClient();
  const updateProduct = useUpdateProduct();
  const [newPrice, setNewPrice] = useState<string>(String(product.price));
  const [newCost, setNewCost] = useState<string>(String(product.costPrice));
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const price = parseFloat(newPrice);
  const cost = parseFloat(newCost);
  const priceValid = !isNaN(price) && price >= 0;
  const costValid = !isNaN(cost) && cost >= 0;
  const isValid = priceValid && costValid;
  const priceChanged = priceValid && price !== product.price;
  const costChanged = costValid && cost !== product.costPrice;
  const hasChange = priceChanged || costChanged;
  const margin = priceValid && costValid && price > 0 ? ((price - cost) / price * 100) : null;

  const handleSave = async () => {
    if (!isValid || !hasChange) return;
    setSaving(true);
    try {
      const data: Record<string, number> = {};
      if (priceChanged) data.price = price;
      if (costChanged) data.costPrice = cost;
      await updateProduct.mutateAsync({ id: product.id, data });
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      setDone(true);
      setTimeout(onClose, 1200);
    } catch {
      // button re-enables
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-muted/40 rounded-lg px-4 py-3">
        <p className="font-semibold">{product.name}</p>
        <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Selling Price (₦)</label>
          <p className="text-xs text-muted-foreground">Current: ₦{product.price.toFixed(2)}</p>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={newPrice}
            onChange={e => setNewPrice(e.target.value)}
            className="text-lg h-12"
            autoFocus
          />
          {priceChanged && (
            <p className={`text-xs font-medium ${price > product.price ? "text-green-700" : "text-red-600"}`}>
              {price > product.price ? "▲" : "▼"} ₦{product.price.toFixed(2)} → ₦{price.toFixed(2)}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Cost Price (₦)</label>
          <p className="text-xs text-muted-foreground">Current: ₦{product.costPrice.toFixed(2)}</p>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={newCost}
            onChange={e => setNewCost(e.target.value)}
            className="text-lg h-12"
          />
          {costChanged && (
            <p className={`text-xs font-medium ${cost < product.costPrice ? "text-green-700" : "text-orange-600"}`}>
              {cost < product.costPrice ? "▼" : "▲"} ₦{product.costPrice.toFixed(2)} → ₦{cost.toFixed(2)}
            </p>
          )}
        </div>
      </div>

      {isValid && margin !== null && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium ${
          margin >= 30 ? "bg-green-50 text-green-700 border border-green-200"
          : margin >= 10 ? "bg-yellow-50 text-yellow-700 border border-yellow-200"
          : "bg-red-50 text-red-700 border border-red-200"
        }`}>
          <TrendingUp className="w-4 h-4" />
          Margin: {margin.toFixed(1)}% {margin < 10 ? "— very low margin" : margin >= 30 ? "— healthy margin" : "— acceptable margin"}
        </div>
      )}

      <div className="flex gap-2 justify-end">
        <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={handleSave} disabled={!isValid || !hasChange || saving || done}>
          {done ? <><CheckCircle className="w-4 h-4 mr-2" />Saved!</>
           : saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</>
           : "Save Price"}
        </Button>
      </div>
    </div>
  );
}

// ----- Import Modal -----

// Maps any reasonable column name variant → our standard field names
function normaliseColumnNames(row: any): any {
  const out: any = {};
  for (const [key, val] of Object.entries(row)) {
    // Strip currency symbols, brackets like (₦), extra spaces, then lowercase
    const k = key.trim().toLowerCase()
      .replace(/\s*\(.*?\)\s*/g, "")   // remove anything in parens e.g. "(₦)"
      .replace(/[\/\-]/g, " ")          // replace slash/dash with space so "SKU/BARCODE" → "sku barcode"
      .replace(/[^a-z0-9 _]/g, "")     // remove remaining special chars
      .replace(/\s+/g, " ")            // collapse spaces
      .trim();

    if (["name", "product name", "product", "item name", "item"].includes(k))
      out.name = val;
    else if (["sku", "barcode", "code", "product code", "item code", "ref", "reference",
              "sku barcode", "skubarcode", "sku code", "barcode sku", "sku barcode number"].includes(k))
      out.sku = val;
    else if (["price", "selling price", "unit price", "sale price", "retail price", "sell price",
               "resell price", "resale price", "market price", "sales price", "selling", "sp",
               "srp", "mrp", "list price", "customer price"].includes(k))
      out.price = val;
    else if (["costprice", "cost price", "cost", "buying price", "purchase price", "buy price", "landing cost"].includes(k))
      out.costPrice = val;
    else if (["stock", "quantity", "qty", "stock quantity", "available", "available stock",
               "inventory", "units", "in stock", "on hand", "quantity on hand", "current stock",
               "opening stock", "closing stock", "pcs", "pieces", "count", "no of units",
               "number of units", "no of pcs", "no of pieces", "bal", "balance",
               "stock balance", "remaining", "remaining stock", "total units", "total qty",
               "total quantity", "unit count", "item count"].includes(k))
      out.stock = val;
    else if (["reorderlevel", "reorder level", "reorder", "min stock", "minimum stock", "min qty"].includes(k))
      out.reorderLevel = val;
    else if (["unit", "unit of measure", "uom", "measure"].includes(k))
      out.unit = val;
    else if (["description", "notes", "details", "product description", "note"].includes(k))
      out.description = val;
    else if (["category", "category name", "dept", "department"].includes(k))
      out.category = val;
    else if (["brand", "brand name", "manufacturer", "make"].includes(k))
      out.brand = val;
    else if (["date added", "date created", "created at"].includes(k))
      {} // skip — read-only metadata
    else
      out[key] = val; // preserve unknown columns as-is
  }
  return out;
}

function normaliseRows(raw: any[], isEnterprise: boolean): { rows: any[]; autoNameCount: number; autoSkuCount: number } {
  // Filter out completely blank rows (e.g. spacer rows with no product name, sku, or price)
  const nonEmpty = raw.filter(r => {
    const vals = Object.values(r).map(v => String(v ?? "").trim());
    return vals.some(v => v !== "");
  });
  // Further filter: keep only rows that have at least a name OR a sku OR a non-zero price
  const meaningful = nonEmpty.filter(r => {
    const nameKey = Object.keys(r).find(k => /^(product|name|item)/i.test(k));
    const skuKey  = Object.keys(r).find(k => /sku|barcode|code/i.test(k));
    const priceKey = Object.keys(r).find(k => /price|selling/i.test(k));
    const name  = nameKey  ? String(r[nameKey]  ?? "").trim() : "";
    const sku   = skuKey   ? String(r[skuKey]   ?? "").trim() : "";
    const price = priceKey ? String(r[priceKey] ?? "").trim() : "";
    return name !== "" || sku !== "" || price !== "";
  });
  const capped = meaningful.slice(0, isEnterprise ? meaningful.length : 50);
  let autoNameCount = 0;
  let autoSkuCount = 0;
  const ts = Date.now();
  const rows = capped.map((r, i) => {
    const out = normaliseColumnNames(r);
    if (!out.name || String(out.name).trim() === "") {
      out.name = `Unnamed Product ${i + 1}`;
      autoNameCount++;
    }
    if (!out.sku || String(out.sku).trim() === "") {
      out.sku = `IMP-${ts}-${String(i + 1).padStart(3, "0")}`;
      autoSkuCount++;
    }
    if (!out.price && out.price !== 0) out.price = 0;
    return out;
  });
  return { rows, autoNameCount, autoSkuCount };
}

const ACCEPTED_COLUMNS = [
  { label: "Product Name", values: ["name", "product name", "product", "item name", "item"] },
  { label: "SKU / Barcode", values: ["sku", "barcode", "code", "product code", "item code", "ref", "reference"] },
  { label: "Selling Price ★", values: ["price", "selling price", "unit price", "sale price", "retail price", "sell price", "resell price", "resale price", "market price", "sales price", "sp", "srp", "mrp", "list price", "customer price"] },
  { label: "Cost Price", values: ["cost price", "cost", "costprice", "buying price", "purchase price", "buy price", "landing cost"] },
  { label: "Stock / Qty", values: ["stock", "quantity", "qty", "stock quantity", "available", "available stock", "inventory", "units", "in stock", "on hand", "quantity on hand", "current stock", "opening stock", "closing stock", "pcs", "pieces", "count", "no of units", "number of units", "no of pcs", "no of pieces", "bal", "balance", "stock balance", "remaining", "remaining stock", "total units", "total qty", "total quantity", "unit count", "item count"] },
  { label: "Reorder Level", values: ["reorder level", "reorder", "min stock", "minimum stock", "min qty"] },
  { label: "Unit", values: ["unit", "unit of measure", "uom", "measure"] },
  { label: "Description", values: ["description", "notes", "details", "product description", "note"] },
  { label: "Category", values: ["category", "category name", "dept", "department"] },
  { label: "Brand", values: ["brand", "brand name", "manufacturer", "make"] },
];

function ImportModal({ onClose }: { onClose: () => void }) {
  const { store } = useAuth();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [showCols, setShowCols] = useState(false);

  const isEnterprise = store?.plan === "enterprise";

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setConfirmed(false);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = new Uint8Array(ev.target!.result as ArrayBuffer);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as any[];
      setRawRows(rows);
    };
    reader.readAsArrayBuffer(file);
  };

  const { rows: preview, autoNameCount, autoSkuCount } = rawRows.length > 0
    ? normaliseRows(rawRows, isEnterprise)
    : { rows: [], autoNameCount: 0, autoSkuCount: 0 };

  // Check on the NORMALISED rows so any price column variant is accepted
  const hasPriceCol = preview.length > 0 && "price" in preview[0];
  const hasPartialData = autoNameCount > 0 || autoSkuCount > 0;
  const canImport = hasPriceCol && (hasPartialData ? confirmed : true);

  const handleImport = async () => {
    if (!preview.length) return;
    setImporting(true);
    const CHUNK = 100;
    const combined = { success: 0, failed: 0, errors: [] as string[] };
    try {
      for (let i = 0; i < preview.length; i += CHUNK) {
        const chunk = preview.slice(i, i + CHUNK);
        const res = await fetch(`${BASE}/api/products/import`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ products: chunk }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `Server error ${res.status}` }));
          combined.failed += chunk.length;
          combined.errors.push(err.error ?? `Batch ${Math.floor(i / CHUNK) + 1} failed`);
          continue;
        }
        const data = await res.json();
        combined.success += data.success ?? 0;
        combined.failed += data.failed ?? 0;
        combined.errors.push(...(data.errors ?? []));
      }
      setResult(combined);
      if (combined.success > 0) queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
    } catch {
      setResult({ success: combined.success, failed: preview.length - combined.success, errors: ["Network error — check your connection and try again"] });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {!isEnterprise && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-3 text-sm">
          <Crown className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <span className="font-medium text-amber-900">Basic/Pro plan:</span>{" "}
            <span className="text-amber-700">Import is limited to 50 rows per batch. Upgrade to Enterprise for unlimited bulk import.</span>
          </div>
        </div>
      )}

      <div
        className="border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => fileRef.current?.click()}
      >
        <FileSpreadsheet className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="font-medium">{fileName || "Click to select CSV or Excel file"}</p>
        <p className="text-xs text-muted-foreground mt-1">
          Required: a <strong>price</strong> column (also accepts <em>Selling Price</em>, <em>Unit Price</em>, <em>Selling Price (₦)</em>)
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Optional: <code>name</code>, <code>sku</code> / <code>barcode</code>, <code>cost</code> / <code>Cost Price</code>, <code>stock</code> / <code>qty</code>, <code>unit</code>, <code>description</code>
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 italic">Missing name or SKU? We'll fill them in automatically — you can edit them later.</p>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
      </div>

      {/* Accepted column names reference */}
      <div className="border rounded-lg overflow-hidden">
        <button
          type="button"
          className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors text-sm font-medium text-left"
          onClick={() => setShowCols(v => !v)}
        >
          <span className="flex items-center gap-2"><Info className="w-4 h-4 text-muted-foreground" /> Accepted column names for your spreadsheet</span>
          {showCols ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
        {showCols && (
          <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {ACCEPTED_COLUMNS.map(col => (
              <div key={col.label}>
                <p className="font-semibold text-foreground mb-1">{col.label}</p>
                <p className="text-muted-foreground leading-relaxed">{col.values.join(", ")}</p>
              </div>
            ))}
            <p className="col-span-full text-muted-foreground/70 italic pt-1">★ Selling Price is required. All other columns are optional. Column names are case-insensitive.</p>
          </div>
        )}
      </div>

      {rawRows.length > 0 && !hasPriceCol && (
        <div className="text-sm text-destructive bg-destructive/10 px-4 py-3 rounded-lg flex items-center gap-2">
          <XCircle className="w-4 h-4 flex-shrink-0" />
          Missing required column: <strong>price</strong>. Please add a price column to your file.
        </div>
      )}

      {hasPriceCol && hasPartialData && !result && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 space-y-2 text-sm">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div className="font-medium text-amber-900">Some fields are missing in your file</div>
          </div>
          {autoNameCount > 0 && <p className="text-amber-700 ml-6">• <strong>{autoNameCount}</strong> product{autoNameCount > 1 ? "s" : ""} have no name — will be imported as <em>"Unnamed Product N"</em></p>}
          {autoSkuCount > 0 && <p className="text-amber-700 ml-6">• <strong>{autoSkuCount}</strong> product{autoSkuCount > 1 ? "s" : ""} have no SKU — a unique SKU will be auto-generated</p>}
          <p className="text-amber-700 ml-6 text-xs">You can edit these from the Inventory page after import.</p>
          <label className="flex items-center gap-2 ml-6 cursor-pointer">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="rounded" />
            <span className="text-amber-800 font-medium">I understand — import anyway and I'll fix these later</span>
          </label>
        </div>
      )}

      {hasPriceCol && preview.length > 0 && (
        <>
          <div className="text-sm text-muted-foreground">
            Preview: <strong>{preview.length}</strong> product{preview.length !== 1 ? "s" : ""} ready to import
            {!isEnterprise && rawRows.length > 50 && <span className="text-amber-600"> · {rawRows.length - 50} rows trimmed (plan limit)</span>}
          </div>
          <div className="overflow-auto max-h-[200px] border rounded-lg text-xs">
            <table className="w-full">
              <thead className="bg-muted sticky top-0">
                <tr>
                  {["name", "sku", "price", "costPrice", "stock", "unit"].map(k => (
                    <th key={k} className="px-3 py-2 text-left font-medium">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 15).map((row, i) => (
                  <tr key={i} className={`border-t ${(row._autoName || row._autoSku) ? "bg-amber-50/50" : "hover:bg-muted/30"}`}>
                    {["name", "sku", "price", "costPrice", "stock", "unit"].map((k, j) => (
                      <td key={j} className="px-3 py-1.5 text-muted-foreground">{String(row[k] ?? "").slice(0, 28)}</td>
                    ))}
                  </tr>
                ))}
                {preview.length > 15 && (
                  <tr><td colSpan={6} className="px-3 py-2 text-center text-muted-foreground italic">...and {preview.length - 15} more rows</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {result && (
        <div className={`rounded-lg px-4 py-3 text-sm ${result.success > 0 ? "bg-emerald-50 border border-emerald-200" : "bg-destructive/10 border border-destructive/20"}`}>
          <div className="flex items-center gap-2 font-medium">
            {result.success > 0 ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
            {result.success > 0 ? `Imported ${result.success} products successfully` : "Import failed"}
            {result.failed > 0 && ` · ${result.failed} failed`}
          </div>
          {result.success > 0 && hasPartialData && (
            <p className="text-emerald-700 text-xs mt-1">
              Products with auto-generated names/SKUs can be edited in Inventory.
            </p>
          )}
          {result.errors.slice(0, 3).map((e, i) => <p key={i} className="text-muted-foreground text-xs mt-1">{e}</p>)}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Close</Button>
        {hasPriceCol && !result && (
          <Button onClick={handleImport} disabled={importing || !canImport} className="gap-2">
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Import {preview.length} Products
          </Button>
        )}
        {result?.success && result.success > 0 && (
          <Button onClick={onClose}>Done</Button>
        )}
      </div>
    </div>
  );
}

export default function Inventory() {
  const queryClient = useQueryClient();
  const { store } = useAuth();
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [uploadingImageFor, setUploadingImageFor] = useState<number | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState<AdjustProduct | null>(null);
  const [pricingProduct, setPricingProduct] = useState<PriceAdjustProduct | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [resettingReorder, setResettingReorder] = useState(false);
  const [removingDuplicates, setRemovingDuplicates] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    if (window.location.search.includes("add=1")) setIsCreateOpen(true);
  }, []);

  useEffect(() => { setPage(1); }, [search, lowStock]);

  const { data: products, isLoading } = useListProducts({ search: search || undefined, lowStock: lowStock || undefined });
  const { data: categories } = useListCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const handleCreate = (data: ProductFormValues, addAnother: boolean) => {
    const payload = {
      ...data,
      categoryId: data.categoryId && data.categoryId !== "none" ? Number(data.categoryId) : undefined,
      unit: data.unit || "piece",
    };
    createProduct.mutate({ data: payload }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        if (!addAnother) setIsCreateOpen(false);
      }
    });
  };

  const handleUpdate = (data: ProductFormValues, _addAnother: boolean) => {
    if (!editingProduct) return;
    const payload = {
      ...data,
      categoryId: data.categoryId && data.categoryId !== "none" ? Number(data.categoryId) : undefined,
      unit: data.unit || "piece",
    };
    updateProduct.mutate({ id: editingProduct.id, data: payload }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        setEditingProduct(null);
      }
    });
  };

  const handleImageUpload = async (productId: number, file: File) => {
    setUploadingImageFor(productId);
    try {
      // 1. Request a presigned upload URL
      const urlRes = await fetch(`${BASE}/api/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) throw new Error("Could not get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();

      // 2. Upload the file directly to GCS
      await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });

      // 3. The public URL for the uploaded file
      const publicUrl = `${BASE}/api/storage/public-objects/${objectPath}`;

      // 4. Save the imageUrl on the product
      const patchRes = await fetch(`${BASE}/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imageUrl: publicUrl }),
      });
      if (!patchRes.ok) throw new Error("Failed to save image");
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      setEditingProduct((prev: any) => prev ? { ...prev, imageUrl: publicUrl } : prev);
    } catch (err) {
      console.error("Image upload failed", err);
    } finally {
      setUploadingImageFor(null);
    }
  };

  const handleImageRemove = async (productId: number) => {
    await fetch(`${BASE}/api/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ imageUrl: "" }),
    });
    queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
    setEditingProduct((prev: any) => prev ? { ...prev, imageUrl: null } : prev);
  };

  const handleEdit = (product: any) => {
    setEditingProduct(product);
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this product?")) {
      deleteProduct.mutate({ id }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() })
      });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Delete ${selectedIds.size} selected product${selectedIds.size !== 1 ? "s" : ""}? This cannot be undone.`)) return;
    setBulkDeleting(true);
    try {
      const res = await fetch(`${BASE}/api/products/bulk`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (!res.ok) throw new Error("Bulk delete failed");
      setSelectedIds(new Set());
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleRemoveDuplicates = async () => {
    if (!confirm("This will delete duplicate products with the same name, keeping only the oldest copy. This cannot be undone. Continue?")) return;
    setRemovingDuplicates(true);
    try {
      const res = await fetch(`${BASE}/api/products/delete-duplicates`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed");
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      alert(data.message || "Done.");
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setRemovingDuplicates(false);
    }
  };

  const handleResetReorderLevels = async () => {
    if (!confirm("This will set the reorder level to 0 for ALL your products — warnings will only show when a product is completely out of stock. Continue?")) return;
    setResettingReorder(true);
    try {
      const res = await fetch(`${BASE}/api/products/reset-reorder-levels`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Reset failed");
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      alert("Done! Reorder level reset to 0 for all products.");
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setResettingReorder(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allPageSelected = pagedProducts.length > 0 && pagedProducts.every(p => selectedIds.has(p.id));
    if (allPageSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        pagedProducts.forEach(p => next.delete(p.id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        pagedProducts.forEach(p => next.add(p.id));
        return next;
      });
    }
  };

  const handleExport = () => {
    if (!products || products.length === 0) return;
    const rows = products.map(p => ({
      Name: p.name,
      SKU: p.sku,
      Brand: (p as any).brand ?? "",
      Category: p.categoryName ?? "",
      "Selling Price (₦)": p.price,
      "Cost Price (₦)": p.costPrice,
      Stock: p.stock,
      "Reorder Level": p.reorderLevel,
      Unit: p.unit ?? "",
      Description: p.description ?? "",
      "Date Added": format(new Date(p.createdAt), "dd/MM/yyyy"),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [22, 14, 16, 18, 16, 8, 14, 10, 30, 14].map(w => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    const storeName = store?.name ? store.name.replace(/\s+/g, "_") : "store";
    XLSX.writeFile(wb, `${storeName}_products_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  const allBrands = Array.from(new Set((products || []).map(p => (p as any).brand).filter(Boolean))) as string[];

  const totalItems = products?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = (products ?? []).slice((safePage - 1) * pageSize, safePage * pageSize);

  const editDefaults: ProductFormValues | undefined = editingProduct ? {
    name: editingProduct.name,
    sku: editingProduct.sku,
    description: editingProduct.description || "",
    categoryId: editingProduct.categoryId ? String(editingProduct.categoryId) : "none",
    brand: (editingProduct as any).brand || "",
    price: Number(editingProduct.price),
    costPrice: Number(editingProduct.costPrice),
    stock: editingProduct.stock,
    reorderLevel: editingProduct.reorderLevel,
    unit: editingProduct.unit || "piece",
  } : undefined;

  const planLimit = store?.plan === "enterprise" ? null : store?.plan === "pro" ? 2000 : store?.plan === "basic" ? 1500 : null;
  const productCount = products?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventory</h1>
          <p className="text-muted-foreground mt-1">
            {planLimit ? `${productCount} / ${planLimit} products` : `${productCount} products`}
            <span className="ml-2 capitalize text-xs bg-muted px-2 py-0.5 rounded-full">{store?.plan || "trial"} plan</span>
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={handleExport} disabled={!products || products.length === 0} className="gap-2">
            <Download className="w-4 h-4" /> Export Excel
          </Button>
          <Button variant="outline" onClick={() => setIsImportOpen(true)} className="gap-2">
            <FileSpreadsheet className="w-4 h-4" /> Import CSV/Excel
          </Button>
          <Button variant="outline" onClick={handleResetReorderLevels} disabled={resettingReorder || !products || products.length === 0} className="gap-2 text-amber-700 border-amber-300 hover:bg-amber-50">
            {resettingReorder ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />} Fix Stock Warnings
          </Button>
          <Button variant="outline" onClick={handleRemoveDuplicates} disabled={removingDuplicates || !products || products.length === 0} className="gap-2 text-rose-700 border-rose-300 hover:bg-rose-50">
            {removingDuplicates ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />} Remove Duplicates
          </Button>
          <Button variant="outline" onClick={() => setIsPrintOpen(true)} disabled={!products || products.length === 0} className="gap-2">
            <Printer className="w-4 h-4" /> Print Labels
          </Button>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Product
          </Button>
        </div>
      </div>

      {/* Add Product — full side panel */}
      <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
          <SheetHeader className="px-6 pt-5 pb-0 flex-shrink-0">
            <SheetTitle className="text-xl">Add New Product</SheetTitle>
          </SheetHeader>
          <div className="flex-1 flex flex-col min-h-0">
            <ProductForm
              categories={categories}
              brands={allBrands}
              onSubmit={handleCreate}
              onCancel={() => setIsCreateOpen(false)}
              isPending={createProduct.isPending}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit Product — full side panel */}
      <Sheet open={!!editingProduct} onOpenChange={(o) => !o && setEditingProduct(null)}>
        <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
          <SheetHeader className="px-6 pt-5 pb-0 flex-shrink-0">
            <SheetTitle className="text-xl">Edit Product</SheetTitle>
          </SheetHeader>
          {/* Product Image Upload */}
          {editingProduct && (
            <div className="px-6 pt-4 pb-0 flex-shrink-0">
              <div className="flex items-center gap-4 p-3 border rounded-xl bg-muted/30">
                <div className="w-16 h-16 rounded-lg border bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {editingProduct.imageUrl
                    ? <img src={editingProduct.imageUrl} alt="Product" className="w-full h-full object-cover" />
                    : <Package className="w-7 h-7 text-muted-foreground/40" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium mb-1">Product Image</p>
                  <p className="text-xs text-muted-foreground mb-2">PNG, JPG, or WebP. Shown in your online storefront.</p>
                  <div className="flex gap-2">
                    <label className="cursor-pointer">
                      <input type="file" accept="image/*" className="sr-only" onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(editingProduct.id, f);
                        e.target.value = "";
                      }} />
                      <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 border rounded-md bg-white hover:bg-muted cursor-pointer">
                        {uploadingImageFor === editingProduct.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                        {uploadingImageFor === editingProduct.id ? "Uploading..." : "Upload Image"}
                      </span>
                    </label>
                    {editingProduct.imageUrl && (
                      <button type="button" onClick={() => handleImageRemove(editingProduct.id)} className="text-xs px-3 py-1.5 border rounded-md text-destructive hover:bg-destructive/5">Remove</button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className="flex-1 flex flex-col min-h-0">
            <ProductForm
              key={editingProduct?.id}
              defaultValues={editDefaults}
              categories={categories}
              brands={allBrands}
              onSubmit={handleUpdate}
              onCancel={() => setEditingProduct(null)}
              isPending={updateProduct.isPending}
              isEdit
            />
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" /> Import Products from CSV/Excel
            </DialogTitle>
          </DialogHeader>
          <ImportModal onClose={() => setIsImportOpen(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!adjustingProduct} onOpenChange={open => { if (!open) setAdjustingProduct(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5" /> Adjust Stock
            </DialogTitle>
          </DialogHeader>
          {adjustingProduct && (
            <StockAdjustDialog
              product={adjustingProduct}
              onClose={() => setAdjustingProduct(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!pricingProduct} onOpenChange={open => { if (!open) setPricingProduct(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" /> Adjust Price
            </DialogTitle>
          </DialogHeader>
          {pricingProduct && (
            <PriceAdjustDialog
              product={pricingProduct}
              onClose={() => setPricingProduct(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <BarcodePrinter
        open={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        products={products ?? []}
        storeName={store?.name ?? ""}
      />

      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button variant={lowStock ? "default" : "outline"} onClick={() => setLowStock(!lowStock)}>
          <AlertTriangle className="w-4 h-4 mr-2" /> Low Stock
        </Button>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-destructive/10 border border-destructive/20 rounded-md">
          <span className="text-sm font-medium text-destructive">{selectedIds.size} product{selectedIds.size !== 1 ? "s" : ""} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set())}>Deselect All</Button>
            <Button variant="destructive" size="sm" className="gap-2" onClick={handleBulkDelete} disabled={bulkDeleting}>
              {bulkDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Delete {selectedIds.size} Product{selectedIds.size !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}

      <div className="border rounded-md overflow-hidden">
        <Table>
          <TableHeader className="sticky top-0 bg-background z-10">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={pagedProducts.length > 0 && pagedProducts.every(p => selectedIds.has(p.id))}
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead>Product</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={9} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : products?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                      <Package className="w-6 h-6 text-muted-foreground/50" />
                    </div>
                    <div>
                      <p className="font-semibold">No products yet</p>
                      <p className="text-sm text-muted-foreground mt-0.5">Add your first product to start tracking inventory and making sales.</p>
                    </div>
                    <Button size="sm" className="gap-2 mt-1" onClick={() => setIsCreateOpen(true)}>
                      <Plus className="w-4 h-4" /> Add Your First Product
                    </Button>
                    <p className="text-xs text-muted-foreground/60">💡 Tip: Add a category first to keep products organised</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : pagedProducts.map(p => (
              <TableRow key={p.id} className={selectedIds.has(p.id) ? "bg-muted/40" : ""}>
                <TableCell><Checkbox checked={selectedIds.has(p.id)} onCheckedChange={() => toggleSelect(p.id)} /></TableCell>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-muted-foreground">{p.sku}</TableCell>
                <TableCell>{p.categoryName ? <Badge variant="secondary">{p.categoryName}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>₦{Number(p.price).toFixed(2)}</TableCell>
                <TableCell>₦{Number(p.costPrice).toFixed(2)}</TableCell>
                <TableCell>
                  <span className={p.stock <= p.reorderLevel ? "text-destructive font-semibold" : ""}>
                    {p.stock}
                    {p.stock <= p.reorderLevel && <AlertTriangle className="inline w-3 h-3 ml-1 text-destructive" />}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{p.unit}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost" size="icon"
                      title="Adjust Stock"
                      onClick={() => setAdjustingProduct({ id: p.id, name: p.name, sku: p.sku, stock: p.stock, unit: p.unit ?? "piece" })}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost" size="icon"
                      title="Adjust Price"
                      onClick={() => setPricingProduct({ id: p.id, name: p.name, sku: p.sku, price: Number(p.price), costPrice: Number(p.costPrice) })}
                    >
                      <TrendingUp className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(p)}><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(p.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Button
              variant="outline" size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={safePage <= 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            {getPageNumbers(safePage, totalPages).map((pg, i) =>
              pg === "..." ? (
                <span key={`e-${i}`} className="px-2 text-sm text-muted-foreground select-none">…</span>
              ) : (
                <Button
                  key={pg}
                  variant={pg === safePage ? "default" : "outline"}
                  size="sm"
                  className="w-9"
                  onClick={() => setPage(pg as number)}
                >
                  {pg}
                </Button>
              )
            )}
            <Button
              variant="outline" size="sm"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, totalItems)} of {totalItems}
            </span>
            <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setPage(1); }}>
              <SelectTrigger className="w-28 h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100].map(n => (
                  <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {(products?.length ?? 0) > 0 && (() => {
        const totalProducts = products!.length;
        const totalStockValue = products!.reduce((s, p) => s + Number(p.price) * p.stock, 0);
        const totalCostValue = products!.reduce((s, p) => s + Number(p.costPrice) * p.stock, 0);
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-muted/30 border rounded-md text-sm">
            <span className="text-muted-foreground font-medium">{totalProducts} product{totalProducts !== 1 ? "s" : ""}</span>
            <div className="flex gap-6">
              <span className="text-muted-foreground">Cost Value: <strong className="text-foreground">{formatCurrency(totalCostValue)}</strong></span>
              <span className="text-muted-foreground">Stock Value: <strong className="text-foreground">{formatCurrency(totalStockValue)}</strong></span>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
