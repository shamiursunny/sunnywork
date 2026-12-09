export type FieldLeaf = {
  path: string;
  key: string;
  type: string;
  preview: string;
  children?: FieldLeaf[];
};

export function valueType(v: unknown): string {
  if (v == null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

export function previewOf(v: unknown): string {
  if (v == null) return "empty";
  if (typeof v === "string") return v.length > 40 ? `${v.slice(0, 40)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `${v.length} items`;
  if (typeof v === "object") return `${Object.keys(v).length} fields`;
  return String(v);
}

export function objectToFields(obj: unknown, prefix = ""): FieldLeaf[] {
  if (obj == null) return [];
  if (typeof obj !== "object") {
    return prefix
      ? [{ path: prefix, key: prefix.split(".").pop() ?? prefix, type: valueType(obj), preview: previewOf(obj) }]
      : [];
  }
  if (Array.isArray(obj)) {
    const out: FieldLeaf[] = [];
    const n = Math.min(obj.length, 4);
    for (let i = 0; i < n; i++) {
      const path = prefix ? `${prefix}[${i}]` : `[${i}]`;
      const child = obj[i];
      if (child && typeof child === "object") {
        out.push({
          path,
          key: `[${i}]`,
          type: valueType(child),
          preview: previewOf(child),
          children: objectToFields(child, path),
        });
      } else {
        out.push({ path, key: `[${i}]`, type: valueType(child), preview: previewOf(child) });
      }
    }
    return out;
  }
  return Object.entries(obj as Record<string, unknown>).map(([key, val]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const leaf: FieldLeaf = { path, key, type: valueType(val), preview: previewOf(val) };
    if (val && typeof val === "object") leaf.children = objectToFields(val, path);
    return leaf;
  });
}

export function tokenFor(moduleNumber: number, path: string): string {
  return path ? `{{${moduleNumber}.${path}}}` : `{{${moduleNumber}}}`;
}
