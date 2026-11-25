import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import type { Role } from "../types/catalog";
import { authApi, type Profile } from "../features/auth/api/authApi";
import { setMockLearningStudentId } from "../api/mockLearningIdentity";
type Auth = {
  isRestoringSession: boolean;
  role: Role | null;
  profile: Profile | null;
  setRole: (r: Role | null) => void;
  setProfile: (profile: Profile | null) => void;
};

const C = createContext<Auth>({
  isRestoringSession: true,
  role: null,
  profile: null,
  setRole: () => undefined,
  setProfile: () => undefined,
});

export function AuthProvider({ children }: PropsWithChildren) {
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(
    import.meta.env.VITE_API_MODE === "real",
  );

  function setProfile(profile: Profile | null) {
    setProfileState(profile);
    setRole(profile?.role ?? null);
  }

  function updateRole(nextRole: Role | null) {
    setRole(nextRole);
    if (!nextRole) setProfileState(null);
  }

  useEffect(() => {
    if (import.meta.env.VITE_API_MODE !== "real") return;

    authApi
      .me()
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setIsRestoringSession(false));
  }, []);

  useEffect(() => {
    setMockLearningStudentId(
      profile?.role === "STUDENT" ? `student-${profile.id}` : undefined,
    );
  }, [profile]);

  return (
    <C.Provider
      value={{
        isRestoringSession,
        role,
        profile,
        setRole: updateRole,
        setProfile,
      }}
    >
      {children}
    </C.Provider>
  );
}
export const useAuth = () => useContext(C);
