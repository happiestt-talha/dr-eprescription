"use client";

import { useState } from "react";

/**
 * State that starts from a server value and follows it whenever the server
 * sends a new one. For controls that show a change before it's confirmed.
 */
export function useServerValue(serverValue) {
  const [value, setValue] = useState(serverValue);
  const [seen, setSeen] = useState(serverValue);
  if (seen !== serverValue) {
    setSeen(serverValue);
    setValue(serverValue);
    return [serverValue, setValue];
  }
  return [value, setValue];
}
