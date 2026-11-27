import { createContext, useContext } from "react";

// open({ barber, service }) shows the booking popup, optionally pre-filled
export const BookingContext = createContext({ open: () => {}, close: () => {} });
export const useBooking = () => useContext(BookingContext);
