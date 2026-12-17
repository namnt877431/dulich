/** Biến địa chỉ web trong lưu ý thành link bấm được. */
export function Linkified({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/g).map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-semibold text-[#B23C0C] underline underline-offset-2"
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}
