import { motion, AnimatePresence } from "framer-motion";
import { useSavedRestaurants, type SaveBucket } from "@/hooks/use-saved-restaurants";

interface SaveBucketPickerProps {
  restaurantId: number;
  restaurantName: string;
  open: boolean;
  onClose: () => void;
}

export function SaveBucketPicker({ restaurantId, restaurantName, open, onClose }: SaveBucketPickerProps) {
  const { isSaved, getBucket, saveToMine, saveToPartner, unsave } = useSavedRestaurants();
  const currentBucket = getBucket(restaurantId);
  const alreadySaved = isSaved(restaurantId);

  const handleSelect = (bucket: SaveBucket) => {
    if (currentBucket === bucket) {
      unsave(restaurantId);
    } else if (bucket === "mine") {
      saveToMine(restaurantId);
    } else {
      saveToPartner(restaurantId);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[70] bg-black/30"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 26, stiffness: 260, mass: 0.8 }}
            className="fixed left-0 right-0 bottom-0 z-[71] bg-white rounded-t-[24px] overflow-hidden safe-bottom"
            style={{ boxShadow: "0 -4px 30px rgba(0,0,0,0.12), 0 2px 10px rgba(0,0,0,0.06)" }}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-8 h-1 rounded-full bg-gray-200" />
            </div>

            <div className="px-5 pt-1 pb-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50 mb-1">Save to</p>
              <p className="text-[14px] font-semibold tracking-tight truncate">{restaurantName}</p>
            </div>

            <div className="px-4 pb-5 space-y-2">
              <button
                onClick={() => handleSelect("mine")}
                data-testid="button-save-mine"
                className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-[18px] border-2 transition-all duration-200 active:scale-[0.97] ${
                  currentBucket === "mine"
                    ? "border-red-300 bg-red-50/50"
                    : "border-gray-100 bg-white hover:border-gray-200"
                }`}
                style={{ boxShadow: currentBucket === "mine" ? "0 4px 16px -4px rgba(239,68,68,0.15)" : "0 1px 4px rgba(0,0,0,0.03)" }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                  style={{ background: "linear-gradient(135deg, hsl(0,70%,94%) 0%, hsl(350,60%,88%) 100%)" }}
                >
                  ❤️
                </div>
                <div className="flex-1 text-left">
                  <p className="font-bold text-[13px]">My Saves</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Your personal favorites</p>
                </div>
                {currentBucket === "mine" && (
                  <div className="w-5 h-5 rounded-full bg-red-400 flex items-center justify-center">
                    <span className="text-white text-[10px] font-bold">✓</span>
                  </div>
                )}
              </button>

              <button
                onClick={() => handleSelect("partner")}
                data-testid="button-save-partner"
                className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-[18px] border-2 transition-all duration-200 active:scale-[0.97] ${
                  currentBucket === "partner"
                    ? "border-pink-300 bg-pink-50/50"
                    : "border-gray-100 bg-white hover:border-gray-200"
                }`}
                style={{ boxShadow: currentBucket === "partner" ? "0 4px 16px -4px rgba(236,72,153,0.15)" : "0 1px 4px rgba(0,0,0,0.03)" }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                  style={{ background: "linear-gradient(135deg, hsl(330,60%,94%) 0%, hsl(340,50%,88%) 100%)" }}
                >
                  💕
                </div>
                <div className="flex-1 text-left">
                  <p className="font-bold text-[13px]">With Partner</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Shared date night picks</p>
                </div>
                {currentBucket === "partner" && (
                  <div className="w-5 h-5 rounded-full bg-pink-400 flex items-center justify-center">
                    <span className="text-white text-[10px] font-bold">✓</span>
                  </div>
                )}
              </button>

              {alreadySaved && (
                <button
                  onClick={() => { unsave(restaurantId); onClose(); }}
                  data-testid="button-unsave"
                  className="w-full py-2 text-center text-[11px] font-semibold text-muted-foreground/50 active:text-red-400 transition-colors"
                >
                  Remove from saves
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
