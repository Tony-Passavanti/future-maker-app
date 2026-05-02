import { cn } from "@/lib/utils";

const PHRASE = "I am a Future Maker";

const LETTER_STAGGER_MS = 60;

export interface FutureMakerWordmarkProps {
  className?: string;
}

export function FutureMakerWordmark({ className }: FutureMakerWordmarkProps) {
  const words = PHRASE.split(" ");
  let runningLetterIndex = 0;
  const wordsWithLetterIndices = words.map((word) => {
    const letters = Array.from(word).map((char) => ({
      char,
      index: runningLetterIndex++,
    }));
    return { word, letters };
  });

  return (
    <span
      role="img"
      aria-label={PHRASE}
      data-testid="future-maker-wordmark"
      className={cn(
        "font-heading inline-flex flex-wrap items-baseline justify-center gap-x-[0.25em] text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl",
        className,
      )}
    >
      {wordsWithLetterIndices.map(({ word, letters }, wordIndex) => (
        <span
          key={`${word}-${wordIndex}`}
          aria-hidden="true"
          className="inline-flex"
        >
          {letters.map(({ char, index }) => (
            <span
              key={index}
              data-wordmark-letter
              aria-hidden="true"
              className="future-maker-wordmark-letter"
              style={{ animationDelay: `${index * LETTER_STAGGER_MS}ms` }}
            >
              {char}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
