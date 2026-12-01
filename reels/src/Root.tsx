import { Composition } from "remotion";
import { Reel, REEL_FRAMES, type ReelProps } from "./Reel";
import verdicts from "./verdicts.json";

// One composition per dispute in verdicts.json (made by `npm run verdicts`).
export const Root = () => (
  <>
    {Object.values(verdicts as Record<string, ReelProps>).map((d) => (
      <Composition
        key={d.id}
        id={d.id}
        component={Reel}
        durationInFrames={REEL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={d}
      />
    ))}
  </>
);
