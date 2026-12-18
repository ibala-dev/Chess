import playIcon from "../public/playimage.png"
import { Button } from "./Button";


interface PlayOnlineProps {
  minutes: number;
  setMinutes: (minutes: number) => void;
  showTimes: boolean;
  setShowTimes: (show: boolean) => void;
  isWaiting: boolean;
  onStart: () => void;
}

export function PlayOnline({
  minutes,
  setMinutes,
  showTimes,
  setShowTimes,
  isWaiting,
  onStart,
}: PlayOnlineProps) {
  return (
    <div className="flex w-full flex-col gap-3">
      <Button onClick={() => setShowTimes(true)}>
        <div className="flex flex-row items-center gap-2">
          <img src={playIcon} width="50" height="50" alt="" />
          <span>
            {isWaiting ? "Waiting for opponent..." : "Play Online"}
          </span>
        </div>
      </Button>

      {showTimes && !isWaiting && (
        <>
          <select
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            className="w-full rounded bg-stone-700 p-3 text-white"
          >
            <option value={10}>10 minutes</option>
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes</option>
          </select>

          <Button onClick={onStart}>Start</Button>
        </>
      )}
    </div>
  );
}
