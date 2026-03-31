'use client';
import { useEffect, useRef } from 'react';
import katex from 'katex';

/**
 * MathText — Renderiza texto con expresiones matemáticas LaTeX.
 * 
 * Soporta dos formatos:
 *  - Inline:  $expresión$  o \(expresión\)
 *  - Display: $$expresión$$ o \[expresión\]
 * 
 * Además, auto-detecta expresiones LaTeX sin delimitadores (bare LaTeX)
 * como \frac{}{}, \sqrt{}, \sum_{}, etc. y las envuelve automáticamente.
 */
export default function MathText({ text, className = '', style = {} }) {
    const containerRef = useRef(null);

    useEffect(() => {
        if (!containerRef.current || !text) return;
        const sanitized = sanitizeLatex(String(text));
        containerRef.current.innerHTML = renderMathText(sanitized);
    }, [text]);

    if (!text) return null;

    return (
        <span
            ref={containerRef}
            className={`math-text ${className}`}
            style={style}
        />
    );
}

// ──────────────────────────────────────────────────
// PRE-PROCESSING: Sanitize AI output to fix common LaTeX issues
// ──────────────────────────────────────────────────

// LaTeX commands that indicate math mode
const LATEX_COMMANDS = [
    'frac', 'sqrt', 'sum', 'prod', 'int', 'lim', 'log', 'ln',
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
    'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'theta', 'lambda', 'mu',
    'pi', 'sigma', 'omega', 'phi', 'psi',
    'infty', 'partial', 'nabla',
    'leq', 'geq', 'neq', 'approx', 'equiv', 'sim',
    'times', 'cdot', 'div',
    'mathbb', 'mathbf', 'mathrm', 'text',
    'begin', 'end',
    'left', 'right',
    'angle', 'triangle',
    'overline', 'underline', 'hat', 'bar', 'vec',
    'binom',
    'pm', 'mp',
];

const LATEX_CMD_PATTERN = new RegExp(
    `\\\\(${LATEX_COMMANDS.join('|')})(?=[{\\[_^(\\s]|$)`,
    'g'
);

/**
 * Sanitize text to fix common AI LaTeX formatting issues:
 * 1. Detect bare LaTeX commands not inside $...$ and wrap them
 * 2. Fix malformed $..$ (single dollar with LaTeX inside)
 * 3. Fix {,} number formatting issues
 * 4. Fix \$ used for currency (convert to plain $)
 */
function sanitizeLatex(text) {
    if (!text) return '';
    let s = text;

    // Fix 0: Convert markdown bold/italic to HTML tags
    // **text** → <strong>text</strong>, *text* → <em>text</em>
    // Must be done BEFORE LaTeX processing to avoid interfering with $...$
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(?<![\\$])\*([^*]+)\*(?![\\$])/g, '<em>$1</em>');

    // Fix 1: Replace \$ (escaped currency) with a placeholder, then restore after
    // The AI sometimes writes \$3{,}500\$ meaning currency $3,500
    // We need to detect this pattern and convert to plain text
    s = s.replace(/\\\$(\d[\d{,}.]*)\\\$/g, (_, num) => {
        // Convert {,} to actual comma: 3{,}500 → 3,500
        const clean = num.replace(/\{,\}/g, ',');
        return '$' + clean;
    });

    // Fix 2: Numbers with {,} formatting outside of $ delimiters → plain commas
    // e.g. "3{,}500" → "3,500" (when not in LaTeX mode)
    // But first check if it's inside $...$, if so leave it for KaTeX
    // This handles cases where the AI outputs: "vende aguacates a \3{,}500"
    s = s.replace(/\\(\d)/g, '$1'); // Remove backslash before digits: \3 → 3

    // Fix 3: Auto-detect bare LaTeX commands not inside $...$ and wrap them
    // Strategy: Find sequences containing LaTeX commands not inside dollar signs
    s = wrapBareLatex(s);

    // Fix 4: Clean up {,} in non-math context to regular commas
    // Only do this OUTSIDE of $...$ delimiters
    s = cleanCommasOutsideMath(s);

    return s;
}

/**
 * Find LaTeX commands that are NOT inside $...$ delimiters and wrap them.
 */
function wrapBareLatex(text) {
    // First, identify all regions that are already inside $...$
    const mathRegions = [];
    let i = 0;
    while (i < text.length) {
        if (text[i] === '$') {
            if (text[i + 1] === '$') {
                // Display math $$...$$
                const end = text.indexOf('$$', i + 2);
                if (end !== -1) {
                    mathRegions.push({ start: i, end: end + 2 });
                    i = end + 2;
                    continue;
                }
            }
            // Inline math $...$
            const end = text.indexOf('$', i + 1);
            if (end !== -1) {
                mathRegions.push({ start: i, end: end + 1 });
                i = end + 1;
                continue;
            }
        }
        i++;
    }

    // Check if a position is inside a math region
    function isInMath(pos) {
        return mathRegions.some(r => pos >= r.start && pos < r.end);
    }

    // Find bare LaTeX commands and wrap them in $...$
    // We need to find contiguous LaTeX expressions
    let result = '';
    let lastEnd = 0;

    // Pattern to find LaTeX-like sequences outside math delimiters
    // Matches: \command{...} or \command followed by ^, _, {, etc.
    const barePattern = /\\(?:frac|sqrt|sum|prod|int|lim|log|ln|sin|cos|tan|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|sigma|omega|phi|psi|infty|partial|nabla|leq|geq|neq|approx|times|cdot|div|mathbb|angle|triangle|overline|binom|pm|begin|end|left|right|text|mathrm)(?:\[[^\]]*\])?(?:\{[^}]*\})*(?:[_^]\{[^}]*\})*(?:\{[^}]*\})*(?:\s*[+\-=<>]\s*\\?[a-zA-Z{}\d_^\\]*)*|[a-zA-Z]_[{]?[a-zA-Z0-9+\-]+[}]?\s*=\s*\\[a-zA-Z]+/g;

    let match;
    const replacements = [];

    barePattern.lastIndex = 0;
    while ((match = barePattern.exec(text)) !== null) {
        if (!isInMath(match.index)) {
            replacements.push({
                start: match.index,
                end: match.index + match[0].length,
                original: match[0],
            });
        }
    }

    // Apply replacements in reverse to maintain positions
    if (replacements.length === 0) return text;

    let chars = text.split('');
    // Group adjacent bare LaTeX into single expressions
    const groups = [];
    let currentGroup = null;

    for (const rep of replacements) {
        if (currentGroup && rep.start - currentGroup.end <= 3) {
            // Extend current group
            currentGroup.end = rep.end;
        } else {
            if (currentGroup) groups.push(currentGroup);
            currentGroup = { start: rep.start, end: rep.end };
        }
    }
    if (currentGroup) groups.push(currentGroup);

    // Build result with wrapped LaTeX
    result = '';
    lastEnd = 0;
    for (const group of groups) {
        result += text.substring(lastEnd, group.start);
        const expr = text.substring(group.start, group.end).trim();
        // Only wrap if not already wrapped
        if (!expr.startsWith('$')) {
            result += '$' + expr + '$';
        } else {
            result += expr;
        }
        lastEnd = group.end;
    }
    result += text.substring(lastEnd);

    return result;
}

/**
 * Clean {,} patterns to regular commas when outside of $...$ delimiters.
 */
function cleanCommasOutsideMath(text) {
    let result = '';
    let inMath = false;
    let i = 0;

    while (i < text.length) {
        if (text[i] === '$') {
            inMath = !inMath;
            result += text[i];
            i++;
            continue;
        }

        if (!inMath && text[i] === '{' && text[i + 1] === ',' && text[i + 2] === '}') {
            result += ',';
            i += 3;
            continue;
        }

        result += text[i];
        i++;
    }

    return result;
}

// ──────────────────────────────────────────────────
// RENDERING: Convert text with LaTeX delimiters to HTML
// ──────────────────────────────────────────────────

/**
 * Convierte un string con delimitadores LaTeX en HTML con KaTeX renderizado.
 */
function renderMathText(input) {
    if (!input) return '';

    let result = '';
    let i = 0;
    const str = String(input);

    while (i < str.length) {
        // HTML tags (from markdown conversion): pass through
        if (str[i] === '<' && (str.substring(i).startsWith('<strong>') || str.substring(i).startsWith('</strong>') || str.substring(i).startsWith('<em>') || str.substring(i).startsWith('</em>'))) {
            const tagEnd = str.indexOf('>', i);
            if (tagEnd !== -1) {
                result += str.substring(i, tagEnd + 1);
                i = tagEnd + 1;
                continue;
            }
        }

        // Display math: $$...$$
        if (str[i] === '$' && str[i + 1] === '$') {
            const end = str.indexOf('$$', i + 2);
            if (end !== -1) {
                const latex = str.substring(i + 2, end);
                result += renderKatex(latex, true);
                i = end + 2;
                continue;
            }
        }

        // Display math: \[...\]
        if (str[i] === '\\' && str[i + 1] === '[') {
            const end = str.indexOf('\\]', i + 2);
            if (end !== -1) {
                const latex = str.substring(i + 2, end);
                result += renderKatex(latex, true);
                i = end + 2;
                continue;
            }
        }

        // Inline math: $...$  (but not $$)
        if (str[i] === '$' && str[i + 1] !== '$') {
            const end = str.indexOf('$', i + 1);
            if (end !== -1 && end > i + 1) {
                const latex = str.substring(i + 1, end);
                result += renderKatex(latex, false);
                i = end + 1;
                continue;
            }
        }

        // Inline math: \(...\)
        if (str[i] === '\\' && str[i + 1] === '(') {
            const end = str.indexOf('\\)', i + 2);
            if (end !== -1) {
                const latex = str.substring(i + 2, end);
                result += renderKatex(latex, false);
                i = end + 2;
                continue;
            }
        }

        // Regular character
        result += escapeHtml(str[i]);
        i++;
    }

    return result;
}

function renderKatex(latex, displayMode) {
    try {
        return katex.renderToString(latex, {
            displayMode,
            throwOnError: false,
            strict: false,
            trust: true,
        });
    } catch {
        // Fallback: show the raw LaTeX wrapped in a styled span
        return `<span class="math-fallback">${escapeHtml(latex)}</span>`;
    }
}

function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
