import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { useLineProfile } from "@/hooks/use-line-profile";
import { sendGroupInvite } from "@/lib/liff";
import { BottomNav } from "@/components/BottomNav";
import { useSavedRestaurants } from "@/hooks/use-saved-restaurants";
import { ChevronRight, UserPlus, Unlink, LogIn, LogOut, Heart, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { RestaurantResponse } from "@shared/routes";

const DIETARY_OPTIONS = [
  { value: "halal", label: "Halal", emoji: "🕌" },
  { value: "vegetarian", label: "Vegetarian", emoji: "🥬" },
  { value: "vegan", label: "Vegan", emoji: "🌱" },
  { value: "gluten_free", label: "Gluten Free", emoji: "🌾" },
  { value: "dairy_free", label: "Dairy Free", emoji: "🥛" },
  { value: "nut_free", label: "Nut Free", emoji: "🥜" },
  { value: "shellfish_free", label: "No Shellfish", emoji: "🦐" },
  { value: "pescatarian", label: "Pescatarian", emoji: "🐟" },
];

const CUISINE_OPTIONS = [
  { value: "thai", label: "Thai", emoji: "🇹🇭" },
  { value: "japanese", label: "Japanese", emoji: "🇯🇵" },
  { value: "korean", label: "Korean", emoji: "🇰🇷" },
  { value: "italian", label: "Italian", emoji: "🇮🇹" },
  { value: "mexican", label: "Mexican", emoji: "🇲🇽" },
  { value: "indian", label: "Indian", emoji: "🇮🇳" },
  { value: "chinese", label: "Chinese", emoji: "🇨🇳" },
  { value: "american", label: "American", emoji: "🇺🇸" },
  { value: "french", label: "French", emoji: "🇫🇷" },
  { value: "vietnamese", label: "Vietnamese", emoji: "🇻🇳" },
  { value: "middle_eastern", label: "Middle Eastern", emoji: "🧆" },
  { value: "street_food", label: "Street Food", emoji: "🛒" },
];

const BUDGET_OPTIONS = [
  { value: 1, label: "฿", description: "Budget" },
  { value: 2, label: "฿฿", description: "Moderate" },
  { value: 3, label: "฿฿฿", description: "Upscale" },
  { value: 4, label: "฿฿฿฿", description: "Fine dining" },
];

const DISTANCE_OPTIONS = [
  { value: "1km", label: "1 km" },
  { value: "3km", label: "3 km" },
  { value: "5km", label: "5 km" },
  { value: "10km", label: "10 km" },
  { value: "any", label: "Anywhere" },
];

const PROFILE_STORAGE_KEY = "toast_user_profile";

interface LocalProfile {
  displayName: string;
  pictureUrl: string;
  dietaryRestrictions: string[];
  cuisinePreferences: string[];
  defaultBudget: number;
  defaultDistance: string;
  partnerName: string;
  partnerPictureUrl: string;
  partnerLinked: boolean;
}

function getStoredProfile(): LocalProfile {
  try {
    const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    displayName: "",
    pictureUrl: "",
    dietaryRestrictions: [],
    cuisinePreferences: [],
    defaultBudget: 2,
    defaultDistance: "5km",
    partnerName: "",
    partnerPictureUrl: "",
    partnerLinked: false,
  };
}

function saveProfile(profile: LocalProfile) {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

async function syncToServer(lineUserId: string, profile: LocalProfile) {
  try {
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        lineUserId,
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl || null,
        dietaryRestrictions: profile.dietaryRestrictions,
        cuisinePreferences: profile.cuisinePreferences,
        defaultBudget: profile.defaultBudget,
        defaultDistance: profile.defaultDistance,
        partnerDisplayName: profile.partnerLinked ? profile.partnerName : null,
        partnerPictureUrl: profile.partnerLinked ? profile.partnerPictureUrl : null,
      }),
    });
  } catch {}
}

async function fetchFromServer(lineUserId: string): Promise<Partial<LocalProfile> | null> {
  try {
    const res = await fetch(`/api/profile/${lineUserId}`, { credentials: "include" });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      displayName: data.displayName,
      pictureUrl: data.pictureUrl || "",
      dietaryRestrictions: data.dietaryRestrictions || [],
      cuisinePreferences: data.cuisinePreferences || [],
      defaultBudget: data.defaultBudget || 2,
      defaultDistance: data.defaultDistance || "5km",
      partnerName: data.partnerDisplayName || "",
      partnerPictureUrl: data.partnerPictureUrl || "",
      partnerLinked: !!data.partnerDisplayName,
    };
  } catch { return null; }
}

const springConfig = { type: "spring" as const, damping: 26, stiffness: 260, mass: 0.8 };

export default function Profile() {
  const [, navigate] = useLocation();
  const { profile: lineProfile, liffAvailable, login: lineLogin, logout: lineLogout } = useLineProfile();
  const [localProfile, setLocalProfile] = useState<LocalProfile>(getStoredProfile);
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [partnerInput, setPartnerInput] = useState("");
  const [activeSection, setActiveSection] = useState<string | null>(null);

  useEffect(() => {
    if (lineProfile) {
      setLocalProfile(prev => ({
        ...prev,
        displayName: prev.displayName || lineProfile.displayName,
        pictureUrl: prev.pictureUrl || lineProfile.pictureUrl || "",
      }));
      fetchFromServer(lineProfile.userId).then(serverData => {
        if (serverData) {
          const merged = { ...getStoredProfile(), ...serverData };
          setLocalProfile(merged);
          saveProfile(merged);
        }
      });
    }
  }, [lineProfile]);

  const updateProfile = (updates: Partial<LocalProfile>) => {
    const updated = { ...localProfile, ...updates };
    setLocalProfile(updated);
    saveProfile(updated);
    if (lineProfile?.userId) {
      syncToServer(lineProfile.userId, updated);
    }
  };

  const toggleDietary = (value: string) => {
    const current = localProfile.dietaryRestrictions;
    const next = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    updateProfile({ dietaryRestrictions: next });
  };

  const toggleCuisine = (value: string) => {
    const current = localProfile.cuisinePreferences;
    const next = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    updateProfile({ cuisinePreferences: next });
  };

  const linkPartner = () => {
    if (!partnerInput.trim()) return;
    updateProfile({ partnerName: partnerInput.trim(), partnerPictureUrl: "", partnerLinked: true });
    setShowPartnerModal(false);
    setPartnerInput("");
  };

  const unlinkPartner = () => {
    updateProfile({ partnerName: "", partnerPictureUrl: "", partnerLinked: false });
  };

  const invitePartnerViaLine = async () => {
    if (liffAvailable) {
      await sendGroupInvite("partner-link");
    } else {
      const text = encodeURIComponent(`Join me on Toast!\n\nLet's link our profiles and decide what to eat together!\n\n${window.location.origin}/profile`);
      window.open(`https://line.me/R/msg/text/?${text}`, "_blank");
    }
  };

  const displayName = localProfile.displayName || lineProfile?.displayName || "Toast Lover";
  const pictureUrl = localProfile.pictureUrl || lineProfile?.pictureUrl || "";

  return (
    <div className="w-full min-h-[100dvh] bg-white dark:bg-background" data-testid="profile-page">
      <div className="px-6 pt-14 pb-6">
        <div className="flex items-center justify-between mb-8">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground/40"
            data-testid="text-profile-label"
          >
            Profile
          </p>
          <div className="flex items-center gap-2">
            {!lineProfile && liffAvailable && (
              <button
                onClick={lineLogin}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#06C755] text-white text-xs font-semibold active:scale-95 transition-transform"
                style={{ boxShadow: "0 3px 12px rgba(6,199,85,0.3)" }}
                data-testid="button-line-login"
              >
                <LogIn className="w-3.5 h-3.5" />
                LINE
              </button>
            )}
            {lineProfile && (
              <button
                onClick={lineLogout}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 dark:bg-muted text-muted-foreground text-xs font-medium active:scale-95 transition-transform"
                data-testid="button-line-logout"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-4">
            <div
              className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center text-4xl"
              style={{
                background: pictureUrl ? undefined : "linear-gradient(135deg, #FFCC02 0%, hsl(40,90%,55%) 100%)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
              }}
              data-testid="avatar-profile"
            >
              {pictureUrl ? (
                <img src={pictureUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="drop-shadow-sm">🍞</span>
              )}
            </div>
            {lineProfile && (
              <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#06C755] flex items-center justify-center border-[2.5px] border-white dark:border-background" style={{ boxShadow: "0 2px 8px rgba(6,199,85,0.3)" }}>
                <span className="text-white text-[9px] font-bold">LINE</span>
              </div>
            )}
          </div>
          <input
            type="text"
            value={localProfile.displayName}
            onChange={(e) => updateProfile({ displayName: e.target.value })}
            placeholder="Your name"
            className="text-[22px] font-bold bg-transparent border-none outline-none text-center w-full placeholder:text-muted-foreground/30 tracking-tight"
            data-testid="input-display-name"
          />
          {!liffAvailable && !lineProfile && (
            <p className="text-[11px] text-muted-foreground/50 mt-1">Open in LINE for full features</p>
          )}
          {lineProfile && (
            <p className="text-[11px] text-[#06C755] font-medium mt-1.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#06C755] inline-block" />
              Connected via LINE
            </p>
          )}
        </div>
      </div>

      <div className="px-5 pb-32">
        <StatsRow />

        <div className="mb-3">
          <div
            className="bg-white dark:bg-card rounded-2xl overflow-hidden border border-gray-100 dark:border-border"
          >
            <PartnerRow
              profile={localProfile}
              onInvite={invitePartnerViaLine}
              onManualAdd={() => setShowPartnerModal(true)}
              onUnlink={unlinkPartner}
            />
          </div>
        </div>

        <div className="mb-3">
          <SavedSection />
        </div>

        <div className="mb-3">
          <div
            className="bg-white dark:bg-card rounded-2xl overflow-hidden border border-gray-100 dark:border-border"
          >
            <button
              onClick={() => setActiveSection(activeSection === "dietary" ? null : "dietary")}
              className="w-full px-5 py-4 flex items-center gap-4 active:bg-gray-50/50 dark:active:bg-muted/50 transition-colors"
              data-testid="button-dietary-section"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: "linear-gradient(135deg, hsl(130,45%,92%) 0%, hsl(140,40%,85%) 100%)" }}>
                🥗
              </div>
              <div className="flex-1 text-left">
                <p className="font-bold text-[15px]">Dietary</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {localProfile.dietaryRestrictions.length > 0
                    ? localProfile.dietaryRestrictions.map(v => DIETARY_OPTIONS.find(o => o.value === v)?.label).filter(Boolean).join(", ")
                    : "No restrictions"}
                </p>
              </div>
              <ChevronRight className={`w-4 h-4 text-muted-foreground/40 transition-transform duration-300 ${activeSection === "dietary" ? "rotate-90" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {activeSection === "dietary" && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0 }}
                  transition={springConfig}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {DIETARY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => toggleDietary(opt.value)}
                          data-testid={`toggle-dietary-${opt.value}`}
                          className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-medium transition-all duration-200 active:scale-95 border ${
                            localProfile.dietaryRestrictions.includes(opt.value)
                              ? "bg-foreground text-white border-foreground"
                              : "bg-white dark:bg-muted text-foreground/60 border-gray-100 dark:border-border"
                          }`}
                          style={localProfile.dietaryRestrictions.includes(opt.value) ? { boxShadow: "0 2px 8px rgba(0,0,0,0.15)" } : {}}
                        >
                          <span className="text-sm">{opt.emoji}</span>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mx-5 h-px bg-gray-100 dark:bg-border" />

            <button
              onClick={() => setActiveSection(activeSection === "cuisines" ? null : "cuisines")}
              className="w-full px-5 py-4 flex items-center gap-4 active:bg-gray-50/50 dark:active:bg-muted/50 transition-colors"
              data-testid="button-cuisines-section"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: "linear-gradient(135deg, hsl(25,50%,92%) 0%, hsl(15,45%,85%) 100%)" }}>
                🍜
              </div>
              <div className="flex-1 text-left">
                <p className="font-bold text-[15px]">Cuisines</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {localProfile.cuisinePreferences.length > 0
                    ? localProfile.cuisinePreferences.map(v => CUISINE_OPTIONS.find(o => o.value === v)?.emoji).filter(Boolean).join("  ")
                    : "All cuisines"}
                </p>
              </div>
              <ChevronRight className={`w-4 h-4 text-muted-foreground/40 transition-transform duration-300 ${activeSection === "cuisines" ? "rotate-90" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {activeSection === "cuisines" && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0 }}
                  transition={springConfig}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 pt-1">
                    <div className="grid grid-cols-3 gap-2">
                      {CUISINE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => toggleCuisine(opt.value)}
                          data-testid={`toggle-cuisine-${opt.value}`}
                          className={`flex flex-col items-center gap-1 py-3 px-2 rounded-2xl text-[11px] font-medium transition-all duration-200 active:scale-95 border ${
                            localProfile.cuisinePreferences.includes(opt.value)
                              ? "bg-foreground text-white border-foreground"
                              : "bg-white dark:bg-muted text-foreground/60 border-gray-100 dark:border-border"
                          }`}
                          style={localProfile.cuisinePreferences.includes(opt.value) ? { boxShadow: "0 2px 8px rgba(0,0,0,0.15)" } : {}}
                        >
                          <span className="text-lg">{opt.emoji}</span>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="mb-3">
          <div
            className="bg-white dark:bg-card rounded-2xl overflow-hidden border border-gray-100 dark:border-border"
          >
            <button
              onClick={() => setActiveSection(activeSection === "defaults" ? null : "defaults")}
              className="w-full px-5 py-4 flex items-center gap-4 active:bg-gray-50/50 dark:active:bg-muted/50 transition-colors"
              data-testid="button-defaults-section"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: "linear-gradient(135deg, hsl(45,55%,92%) 0%, hsl(40,50%,85%) 100%)" }}>
                ⚙️
              </div>
              <div className="flex-1 text-left">
                <p className="font-bold text-[15px]">Settings</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {"฿".repeat(localProfile.defaultBudget)} · {localProfile.defaultDistance}
                </p>
              </div>
              <ChevronRight className={`w-4 h-4 text-muted-foreground/40 transition-transform duration-300 ${activeSection === "defaults" ? "rotate-90" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {activeSection === "defaults" && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0 }}
                  transition={springConfig}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 space-y-5">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest mb-3">Budget Level</p>
                      <div className="grid grid-cols-4 gap-2">
                        {BUDGET_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            onClick={() => updateProfile({ defaultBudget: opt.value })}
                            data-testid={`button-budget-${opt.value}`}
                            className={`relative py-3.5 rounded-2xl text-center transition-all duration-200 active:scale-95 border overflow-hidden ${
                              localProfile.defaultBudget === opt.value
                                ? "bg-foreground text-white border-foreground font-bold"
                                : "bg-white dark:bg-muted text-foreground/50 border-gray-100 dark:border-border"
                            }`}
                            style={localProfile.defaultBudget === opt.value ? { boxShadow: "0 4px 12px rgba(0,0,0,0.15)" } : {}}
                          >
                            <p className="text-sm font-semibold">{opt.label}</p>
                            <p className={`text-[8px] mt-0.5 ${localProfile.defaultBudget === opt.value ? "text-white/60" : "text-muted-foreground/50"}`}>{opt.description}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest mb-3">Search Radius</p>
                      <div className="flex gap-2">
                        {DISTANCE_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            onClick={() => updateProfile({ defaultDistance: opt.value })}
                            data-testid={`button-distance-${opt.value}`}
                            className={`flex-1 py-2.5 rounded-xl text-[11px] font-medium transition-all duration-200 active:scale-95 border ${
                              localProfile.defaultDistance === opt.value
                                ? "bg-foreground text-white border-foreground"
                                : "bg-white dark:bg-muted text-foreground/50 border-gray-100 dark:border-border"
                            }`}
                            style={localProfile.defaultDistance === opt.value ? { boxShadow: "0 2px 8px rgba(0,0,0,0.15)" } : {}}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showPartnerModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowPartnerModal(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={springConfig}
              className="w-full max-w-md bg-white dark:bg-card rounded-t-[28px] p-6 pb-10"
              style={{ boxShadow: "0 -10px 40px rgba(0,0,0,0.12)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-200 dark:bg-border rounded-full mx-auto mb-6" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl" style={{ background: "linear-gradient(135deg, hsl(340,50%,92%) 0%, hsl(330,45%,85%) 100%)" }}>
                  💕
                </div>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Link Partner</h3>
                  <p className="text-xs text-muted-foreground">Enter their display name</p>
                </div>
              </div>

              <input
                type="text"
                value={partnerInput}
                onChange={(e) => setPartnerInput(e.target.value)}
                placeholder="Partner's name"
                className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 dark:bg-muted border border-transparent focus:border-gray-200 dark:focus:border-border outline-none text-foreground font-medium placeholder:text-muted-foreground/40 mb-5 transition-colors"
                data-testid="input-partner-name"
                autoFocus
              />

              <div className="flex gap-3">
                <button
                  onClick={() => setShowPartnerModal(false)}
                  className="flex-1 py-3.5 rounded-2xl bg-gray-100 dark:bg-muted text-foreground font-semibold text-sm active:scale-[0.97] transition-transform"
                  data-testid="button-cancel-partner"
                >
                  Cancel
                </button>
                <button
                  onClick={linkPartner}
                  disabled={!partnerInput.trim()}
                  className="flex-1 py-3.5 rounded-2xl bg-foreground text-white font-semibold text-sm active:scale-[0.97] transition-transform disabled:opacity-30"
                  style={{ boxShadow: "0 4px 14px rgba(0,0,0,0.15)" }}
                  data-testid="button-confirm-partner"
                >
                  Link
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomNav showBack={false} />
    </div>
  );
}

function StatsRow() {
  const { mineCount, partnerCount } = useSavedRestaurants();
  const [stats, setStats] = useState({ totalSwipes: 0, likes: 0 });

  useEffect(() => {
    try {
      const tasteData = localStorage.getItem("toast_taste_profile");
      if (tasteData) {
        const parsed = JSON.parse(tasteData);
        let totalLikes = 0;
        let totalSwipes = 0;

        for (const [, data] of Object.entries(parsed)) {
          const d = data as { likes: number; dislikes: number; superlikes: number };
          const likes = (d.likes || 0) + (d.superlikes || 0);
          const total = likes + (d.dislikes || 0);
          totalLikes += likes;
          totalSwipes += total;
        }
        setStats({ totalSwipes, likes: totalLikes });
      }
    } catch {}
  }, []);

  const items = [
    { label: "Swipes", value: stats.totalSwipes, testId: "text-total-swipes" },
    { label: "Liked", value: stats.likes, testId: "text-total-likes" },
    { label: "Saved", value: mineCount, testId: "text-saved-count" },
    { label: "Shared", value: partnerCount, testId: "text-partner-saves" },
  ];

  return (
    <div className="flex items-center justify-around py-4 mb-4 border-b border-gray-100 dark:border-border">
      {items.map((item, idx) => (
        <div key={item.label} className="flex flex-col items-center">
          <p className="text-xl font-bold tracking-tight leading-none" data-testid={item.testId}>{item.value}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

function PartnerRow({ profile, onInvite, onManualAdd, onUnlink }: {
  profile: LocalProfile;
  onInvite: () => void;
  onManualAdd: () => void;
  onUnlink: () => void;
}) {
  const [, navigate] = useLocation();
  const { partnerCount } = useSavedRestaurants();

  return (
    <div data-testid="button-partner-section">
      <div className="px-5 py-4 flex items-center gap-4">
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: "linear-gradient(135deg, hsl(340,50%,92%) 0%, hsl(330,45%,85%) 100%)" }}>
          💕
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px]">Partner</p>
          {profile.partnerLinked ? (
            <div className="flex items-center gap-2 mt-0.5">
              <div className="w-5 h-5 rounded-full bg-gray-200 dark:bg-muted overflow-hidden flex items-center justify-center text-[10px]">
                {profile.partnerPictureUrl ? (
                  <img src={profile.partnerPictureUrl} alt={profile.partnerName} className="w-full h-full object-cover" />
                ) : "👤"}
              </div>
              <p className="text-[11px] text-muted-foreground truncate" data-testid="text-partner-name">{profile.partnerName}</p>
              {partnerCount > 0 && (
                <span className="text-[10px] text-pink-500 font-medium ml-1">{partnerCount} shared</span>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground mt-0.5">Invite or add a partner</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {profile.partnerLinked ? (
            <>
              {partnerCount > 0 && (
                <button
                  onClick={() => navigate("/restaurants?bucket=partner")}
                  className="text-[11px] text-pink-500 font-semibold active:scale-95 transition-transform"
                  data-testid="button-view-partner-saves"
                >
                  View
                </button>
              )}
              <button
                onClick={onUnlink}
                className="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform text-red-400"
                data-testid="button-unlink-partner"
              >
                <Unlink className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onInvite}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#06C755] text-white text-[11px] font-semibold active:scale-95 transition-transform"
                data-testid="button-invite-partner-line"
              >
                <UserPlus className="w-3 h-3" />
                Invite
              </button>
              <button
                onClick={onManualAdd}
                className="text-[11px] text-muted-foreground font-medium active:scale-95 transition-transform"
                data-testid="button-add-partner-manual"
              >
                Add
              </button>
              <ChevronRight className="w-4 h-4 text-muted-foreground/40" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SavedSection() {
  const [, navigate] = useLocation();
  const { data, isSaved, getBucket, unsave, mineCount, partnerCount } = useSavedRestaurants();
  const [expanded, setExpanded] = useState(false);
  const totalSaved = mineCount + partnerCount;

  const allSavedIds = useMemo(() => [...data.mine, ...data.partner], [data]);

  const { data: allRestaurants = [] } = useQuery<RestaurantResponse[]>({
    queryKey: ["/api/restaurants"],
    enabled: allSavedIds.length > 0,
  });

  const savedRestaurants = useMemo(() => {
    return allRestaurants.filter(r => allSavedIds.includes(r.id));
  }, [allRestaurants, allSavedIds]);

  return (
    <div
      className="bg-white dark:bg-card rounded-2xl overflow-hidden border border-gray-100 dark:border-border"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-center gap-4 active:bg-gray-50/50 dark:active:bg-muted/50 transition-colors"
        data-testid="button-saved-section"
      >
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: "linear-gradient(135deg, hsl(0,55%,92%) 0%, hsl(350,50%,85%) 100%)" }}>
          ❤️
        </div>
        <div className="flex-1 text-left">
          <p className="font-bold text-[15px]">Saved</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {totalSaved === 0 ? "No saved restaurants" : `${mineCount} saved · ${partnerCount} shared`}
          </p>
        </div>
        <ChevronRight className={`w-4 h-4 text-muted-foreground/40 transition-transform duration-300 ${expanded ? "rotate-90" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={springConfig}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-1">
              {savedRestaurants.length === 0 ? (
                <div className="text-center py-6">
                  <span className="text-3xl block mb-2">🍽️</span>
                  <p className="text-sm text-muted-foreground">No restaurants saved yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Tap the heart on any restaurant to save it</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {savedRestaurants.map((r) => {
                    const bucket = getBucket(r.id);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center gap-3 p-2.5 rounded-2xl bg-gray-50 dark:bg-muted active:bg-gray-100 dark:active:bg-muted/80 transition-colors"
                        data-testid={`saved-restaurant-${r.id}`}
                      >
                        <button
                          onClick={() => navigate(`/restaurant/${r.id}`)}
                          className="flex items-center gap-3 flex-1 min-w-0"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0">
                            <img src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" />
                          </div>
                          <div className="flex-1 min-w-0 text-left">
                            <p className="text-sm font-semibold truncate">{r.name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              ★ {r.rating} · {r.category}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs">
                            {bucket === "partner" ? "💕" : "❤️"}
                          </span>
                          <button
                            onClick={() => unsave(r.id)}
                            className="w-7 h-7 rounded-full bg-white dark:bg-background flex items-center justify-center active:scale-90 transition-transform border border-gray-100 dark:border-border"
                            data-testid={`button-unsave-${r.id}`}
                          >
                            <X className="w-3 h-3 text-muted-foreground" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
