import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function makeString(number:number): string {
  let outString: string = '';
  const inOptions: string = 'abcdefghijklmnopqrstuvwxyz0123456789';

  for (let i = 0; i < number; i++) {

    outString += inOptions.charAt(Math.floor(Math.random() * inOptions.length));

  }

  return outString + "A1";
}