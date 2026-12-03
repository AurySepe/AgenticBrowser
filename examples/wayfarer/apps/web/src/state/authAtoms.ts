import { atom } from "jotai";

export interface UserDto {
  id: string;
  email: string;
  name: string;
}

export const authTokenAtom = atom<string | null>(null);
export const authUserAtom = atom<UserDto | null>(null);
export const authBootstrappingAtom = atom<boolean>(true);
