function checkPaths(lines) {
  const outputs = new Map();
  lines.forEach((value, index) => {
    const path = value.trim();
    if (!path) return;
    const file = path.endsWith('/') ? path + 'index.html' : path;
    if (!outputs.has(file)) outputs.set(file, []);
    outputs.get(file).push(index + 1);
  });
  const conflicts = [...outputs].filter(([, rows]) => rows.length > 1);
  return { files: outputs.size, conflicts };
}
