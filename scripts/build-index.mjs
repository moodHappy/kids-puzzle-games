import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const GAMES_DIR = path.join(ROOT_DIR, 'games');
const OUTPUT_JSON = path.join(ROOT_DIR, 'games.json');
const OUTPUT_JS = path.join(ROOT_DIR, 'games-data.js');

function extractMeta(html, metaName) {
  const tags = html.match(/<meta\s+[^>]*>/gi) || [];
  for (const tag of tags) {
    const nameMatch = tag.match(/name\s*=\s*["']([^"']+)["']/i);
    if (nameMatch && nameMatch[1].toLowerCase() === metaName.toLowerCase()) {
      const contentMatch = tag.match(/content\s*=\s*["']([^"']*)["']/i);
      if (contentMatch) return contentMatch[1].trim();
    }
  }
  return '';
}

function extractTitle(html, fallback) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match && match[1].trim() ? match[1].trim() : fallback;
}

function getAddedTimestamp(relPath, fullPath) {
  try {
    // 优先读取该文件首次被 Git 提交新增的时间戳
    const out = execFileSync(
      'git',
      ['log', '--diff-filter=A', '--follow', '--format=%ct', '--', relPath],
      { cwd: ROOT_DIR, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (out) {
      const lines = out.split(/\r?\n/).filter(Boolean);
      const ts = parseInt(lines[lines.length - 1], 10);
      if (!Number.isNaN(ts)) return ts * 1000;
    }

    // 兜底：最后一次提交时间
    const lastOut = execFileSync(
      'git',
      ['log', '-1', '--format=%ct', '--', relPath],
      { cwd: ROOT_DIR, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (lastOut) {
      const ts = parseInt(lastOut, 10);
      if (!Number.isNaN(ts)) return ts * 1000;
    }
  } catch (e) {}

  try {
    const stat = fs.statSync(fullPath);
    return Math.round(stat.birthtimeMs || stat.mtimeMs || 0);
  } catch (e) {
    return 0;
  }
}

function walkHtmlFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walkHtmlFiles(fullPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      results.push(fullPath);
    }
  }
  return results;
}

function buildIndex() {
  const games = [];

  if (fs.existsSync(GAMES_DIR)) {
    const ageDirs = fs.readdirSync(GAMES_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory() && /^age-\d+$/i.test(d.name))
      .sort((a, b) => {
        const numA = parseInt(a.name.replace(/\D/g, ''), 10);
        const numB = parseInt(b.name.replace(/\D/g, ''), 10);
        return numA - numB;
      });

    for (const dir of ageDirs) {
      const age = parseInt(dir.name.replace(/\D/g, ''), 10);
      const ageDirPath = path.join(GAMES_DIR, dir.name);
      const htmlFiles = walkHtmlFiles(ageDirPath).sort();

      for (const filePath of htmlFiles) {
        const html = fs.readFileSync(filePath, 'utf-8');
        const baseName = path.basename(filePath, '.html');
        const relPath = path.relative(ROOT_DIR, filePath).split(path.sep).join('/');

        games.push({
          age,
          title: extractTitle(html, baseName),
          icon: extractMeta(html, 'game-icon') || '🎮',
          desc: extractMeta(html, 'game-desc') || '',
          path: relPath,
          addedAt: getAddedTimestamp(relPath, filePath)
        });
      }
    }
  }

  // 按新增时间倒序排列（最新添加的排最前面）
  games.sort((a, b) => (b.addedAt - a.addedAt) || (a.age - b.age) || a.path.localeCompare(b.path));

  const payload = {
    generatedAt: new Date().toISOString(),
    total: games.length,
    games
  };

  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(payload, null, 2), 'utf-8');
  fs.writeFileSync(OUTPUT_JS, `window.GAMES_DATA = ${JSON.stringify(payload, null, 2)};\n`, 'utf-8');
  console.log(`✅ 已自动索引 ${games.length} 个游戏（按最新时间倒序）`);
}

buildIndex();