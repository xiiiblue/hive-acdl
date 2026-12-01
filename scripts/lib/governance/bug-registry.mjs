export function splitMarkdownRow(line) {
  if (!line.startsWith('|') || !line.endsWith('|')) return null;
  return line.slice(1, -1).split('|').map((cell) => cell.trim());
}

export function extractBugRows(content) {
  const lines = content.split('\n');
  const bugs = [];
  let categoryColumn = -1;
  let conclusionColumn = -1;
  let externalColumn = -1;
  let processingColumn = -1;
  let requirementsColumn = -1;
  let severityColumn = -1;
  let sourceColumn = -1;
  let sourceNumberColumn = -1;
  let statusColumn = -1;
  let summaryColumn = -1;
  for (let index = 0; index < lines.length; index += 1) {
    const cells = splitMarkdownRow(lines[index]);
    if (cells?.[0] === '缺陷编号' && cells.includes('处理ACL')) {
      categoryColumn = cells.indexOf('分类');
      conclusionColumn = cells.indexOf('结论或下一步');
      externalColumn = cells.indexOf('外部Issue');
      processingColumn = cells.indexOf('处理ACL');
      requirementsColumn = cells.indexOf('关联REQ');
      severityColumn = cells.indexOf('严重级别');
      sourceColumn = cells.indexOf('来源');
      sourceNumberColumn = cells.indexOf('来源编号');
      statusColumn = cells.indexOf('状态');
      summaryColumn = cells.indexOf('缺陷摘要');
      continue;
    }
    if (processingColumn < 0) continue;
    if (cells === null) {
      categoryColumn = -1;
      conclusionColumn = -1;
      externalColumn = -1;
      processingColumn = -1;
      severityColumn = -1;
      requirementsColumn = -1;
      sourceColumn = -1;
      sourceNumberColumn = -1;
      statusColumn = -1;
      summaryColumn = -1;
      continue;
    }
    if (cells.every((cell) => /^:?-+:?$/u.test(cell))) continue;
    if (!/^BUG-\d{6}$/u.test(cells[0] ?? '')) {
      processingColumn = -1;
      statusColumn = -1;
      continue;
    }
    if (cells.length <= processingColumn) throw new Error(`${cells[0]}的缺陷行缺少处理ACL列`);
    if (statusColumn < 0 || cells.length <= statusColumn) throw new Error(`${cells[0]}的缺陷行缺少状态列`);
    bugs.push({
      category: categoryColumn >= 0 ? cells[categoryColumn] : null,
      cells,
      conclusion: conclusionColumn >= 0 ? cells[conclusionColumn] : null,
      external: externalColumn >= 0 ? cells[externalColumn] : null,
      externalColumn,
      id: cells[0], index, processing: cells[processingColumn], processingColumn,
      requirements: requirementsColumn >= 0 ? cells[requirementsColumn] : null,
      severity: severityColumn >= 0 ? cells[severityColumn] : null,
      source: sourceColumn >= 0 ? cells[sourceColumn] : null,
      sourceNumber: sourceNumberColumn >= 0 ? cells[sourceNumberColumn] : null,
      status: cells[statusColumn], statusColumn,
      summary: summaryColumn >= 0 ? cells[summaryColumn] : null,
    });
  }
  return bugs;
}

export function replaceBugCell(content, { bugId, column, value }) {
  const lines = content.split('\n');
  const header = lines.map(splitMarkdownRow).find((cells) => cells?.[0] === '缺陷编号');
  const columnIndex = header?.indexOf(column) ?? -1;
  if (columnIndex < 0) throw new Error(`BUG台账缺少${column}列`);
  const matches = extractBugRows(content).filter((bug) => bug.id === bugId);
  if (matches.length !== 1) throw new Error(`${bugId}必须在BUG台账中恰好定义一次`);
  const bug = matches[0];
  const cells = splitMarkdownRow(lines[bug.index]);
  cells[columnIndex] = value;
  lines[bug.index] = `|${cells.join('|')}|`;
  return lines.join('\n');
}

export function addBugAclLink(content, { aclId, bugId, recordName }) {
  const matches = extractBugRows(content).filter((bug) => bug.id === bugId);
  if (matches.length !== 1) throw new Error(`${bugId}必须在BUG台账中恰好定义一次`);
  const bug = matches[0];
  const existingAclIds = bug.processing.match(/ACL-\d{6}/gu) ?? [];
  if (existingAclIds.includes(aclId)) throw new Error(`${bugId}已经关联${aclId}`);
  const link = `[\`${aclId}\`](../../03-实施/ACL/${recordName})`;
  const lines = content.split('\n');
  const cells = splitMarkdownRow(lines[bug.index]);
  cells[bug.processingColumn] = bug.processing === '—' ? link : `${bug.processing}、${link}`;
  lines[bug.index] = `|${cells.join('|')}|`;
  return lines.join('\n');
}
