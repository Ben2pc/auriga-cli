// Shared argument parsing for the `gh pr <verb>` guards.
//
// The guards look a pull request up with `gh pr view` before letting
// `gh pr ready` / `gh pr merge` through. To inspect the pull request the
// command is really about, they need both its positional ref and the
// repository named by `--repo` / `-R`: a bare number alone resolves
// against the session's own repository, which is a different pull
// request whenever the command targets another repository.

const OPERATORS = new Set(["&&", "||", ";", "|", "&"]);
const REF_SHAPE = /^(?:\d+|https?:\/\/\S+|[\w./-]+)$/;
const REDIRECT = /^\d*(?:>>?|<)/;
const BARE_REDIRECT = /^\d*(?:>>?|<)$/;

// Split a shell command into words. Quotes group and are dropped; a
// word is `quoted` when any part of it was quoted and `dynamic` when
// the shell would expand it (`$VAR`, `$(...)`, backticks), so its real
// value is unknown to the hook. Unquoted `&&`, `||`, `;`, `|`, `&` and
// newlines become operator tokens.
function tokenize(cmd) {
  const tokens = [];
  let cur = null;
  let quote = null;
  const word = () =>
    (cur ??= { text: "", quoted: false, dynamic: false, op: false });
  const flush = () => {
    if (cur) tokens.push(cur);
    cur = null;
  };
  const operator = (text) => {
    flush();
    tokens.push({ text, quoted: false, dynamic: false, op: true });
  };

  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < cmd.length) {
        cur.text += cmd[++i];
      } else {
        if (quote === '"' && (c === "$" || c === "`")) cur.dynamic = true;
        cur.text += c;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      word().quoted = true;
      quote = c;
    } else if (c === "\\" && cmd[i + 1] === "\n") {
      i++; // line continuation
    } else if (c === "\\" && i + 1 < cmd.length) {
      word().text += cmd[++i];
    } else if (c === "\n") {
      operator(";");
    } else if (/\s/.test(c)) {
      flush();
    } else if (c === ";" || c === "|" || c === "&") {
      const two = cmd.slice(i, i + 2);
      if (two === "&&" || two === "||") {
        operator(two);
        i++;
      } else {
        operator(c);
      }
    } else {
      if (c === "$" || c === "`") word().dynamic = true;
      word().text += c;
    }
  }
  flush();
  return tokens;
}

function isWord(token, pattern) {
  return Boolean(token) && !token.op && !token.quoted && pattern.test(token.text);
}

// Locate the first unquoted `gh pr <verb>` and read the pull request it
// targets. `valueFlags` lists the verb's flags that take a value, so
// that value is not mistaken for the positional ref.
//
// Returns null when the command cannot be located, otherwise:
//   ref         first positional argument (number, URL or branch), or null
//   repo        value of `--repo` / `-R`, or null
//   unresolved  true when ref or repo needs shell expansion — the target
//               is unknown, so the caller must not look anything up
export function parseGhPrTarget(cmd, verb, valueFlags = new Set()) {
  if (typeof cmd !== "string") return null;
  const tokens = tokenize(cmd);
  const verbPattern = new RegExp(`^${verb}$`);
  const start = tokens.findIndex(
    (token, i) =>
      isWord(token, /(?:^|\/)gh$/) &&
      isWord(tokens[i + 1], /^pr$/) &&
      isWord(tokens[i + 2], verbPattern),
  );
  if (start === -1) return null;

  let ref = null;
  let repo = null;
  let unresolved = false;
  let flagsEnded = false;
  let sawPositional = false;

  for (let i = start + 3; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.op && OPERATORS.has(token.text)) break;
    const text = token.text;

    if (!token.quoted && REDIRECT.test(text)) {
      if (BARE_REDIRECT.test(text)) i++; // skip the redirect target
      continue;
    }

    if (!flagsEnded && text.startsWith("-") && text !== "-") {
      if (text === "--") {
        flagsEnded = true;
        continue;
      }
      const eq = text.indexOf("=");
      let name = eq === -1 ? text : text.slice(0, eq);
      let value = eq === -1 ? null : text.slice(eq + 1);
      let valueToken = token;
      if (eq === -1 && /^-R./.test(text)) {
        name = "-R"; // attached short form: -Rowner/repo
        value = text.slice(2);
      }
      const isRepo = name === "--repo" || name === "-R";
      if (value === null && (isRepo || valueFlags.has(name))) {
        const next = tokens[i + 1];
        if (next && !next.op) {
          value = next.text;
          valueToken = next;
          i++;
        }
      }
      if (isRepo && value !== null) {
        repo = value;
        if (valueToken.dynamic) unresolved = true;
      }
      continue;
    }

    if (!sawPositional) {
      sawPositional = true;
      if (token.dynamic) unresolved = true;
      else if (REF_SHAPE.test(text)) ref = text;
    }
  }

  return { ref, repo, unresolved };
}
