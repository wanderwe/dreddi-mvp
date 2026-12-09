import { Composition } from "remotion";
import { Reel, REEL_FRAMES, VOTE_REEL_FRAMES, type ReelProps } from "./Reel";
import { SelfPromise, SELF_PROMISE_FRAMES } from "./SelfPromise";
import { FriendPromise, FRIEND_PROMISE_FRAMES } from "./FriendPromise";
import { FRIEND_PROMISES, SELF_PROMISES } from "./promises";
import verdicts from "./verdicts.json";

// One composition per dispute in verdicts.json (made by `npm run verdicts`) and per promise in promises.ts (to oneself and to a friend).
const size = { fps: 30, width: 1080, height: 1920 };

export const Root = () => (
  <>
    {Object.values(verdicts as Record<string, ReelProps>).map((d) => (
      <Composition key={d.id} id={d.id} component={Reel} durationInFrames={d.ending === "vote" ? VOTE_REEL_FRAMES : REEL_FRAMES} {...size} defaultProps={d} />
    ))}
    {SELF_PROMISES.map((d) => (
      <Composition key={d.id} id={d.id} component={SelfPromise} durationInFrames={SELF_PROMISE_FRAMES} {...size} defaultProps={d} />
    ))}
    {FRIEND_PROMISES.map((d) => (
      <Composition key={d.id} id={d.id} component={FriendPromise} durationInFrames={FRIEND_PROMISE_FRAMES} {...size} defaultProps={d} />
    ))}
  </>
);
