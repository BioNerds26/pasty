const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\])/g;
const keyword = "rounded bg-primary/10 px-1 font-semibold text-primary";

// Shows a mark scheme line with its key words stood out:
// **bold words** and [bracketed words] are highlighted.
export default function KeywordText({ text }) {
  return String(text)
    .split(TOKEN)
    .map((part, i) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return (
          <strong key={i} className={keyword}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (/^\[[^\]]+\]$/.test(part)) {
        return (
          <strong key={i} className={keyword}>
            {part}
          </strong>
        );
      }
      return <span key={i}>{part}</span>;
    });
}
