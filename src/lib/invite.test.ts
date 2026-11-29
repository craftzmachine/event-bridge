import { describe, expect, it } from "vitest";
import { cleanDetails, daysUntil, icsFor, isMapUrl, timeLabel } from "./invite";
import { inviteMessage } from "./guestList";

describe("RSVP invitation", () => {
  it("accepts only Google Maps links over https", () => {
    expect(isMapUrl("https://maps.app.goo.gl/AbC123")).toBe(true);
    expect(isMapUrl("https://www.google.com/maps/place/Kovalam")).toBe(true);
    expect(isMapUrl("https://goo.gl/maps/xyz")).toBe(true);
    expect(isMapUrl("http://maps.app.goo.gl/AbC123")).toBe(false);
    expect(isMapUrl("https://evil.example/maps")).toBe(false);
    expect(isMapUrl("javascript:alert(1)")).toBe(false);
    expect(cleanDetails({ time: "25:00", venueName: "  Taj Green Cove ", map: "https://bad.example" })).toEqual({ venueName: "Taj Green Cove" });
  });

  it("writes times and countdowns", () => {
    expect(timeLabel("18:30")).toBe("6:30 pm");
    expect(timeLabel("09:00")).toBe("9 am");
    expect(timeLabel("12:00")).toBe("12 pm");
    expect(daysUntil("2027-02-12", "2027-02-01")).toBe(11);
  });

  it("makes a calendar file in India time, or all-day without a time", () => {
    const now = new Date("2026-11-29T00:00:00Z");
    const timed = icsFor({ uid: "a@eb", title: "Wedding, Menon; Iyer", date: "2027-02-12", time: "18:30", place: "Taj Green Cove" }, now);
    expect(timed).toContain("DTSTART:20270212T130000Z");
    expect(timed).toContain("DTEND:20270212T160000Z");
    expect(timed).toContain("SUMMARY:Wedding\\, Menon\\; Iyer");
    expect(timed.split("\r\n").at(-2)).toBe("END:VCALENDAR");
    const allDay = icsFor({ uid: "b@eb", title: "Haldi", date: "2027-02-28" }, now);
    expect(allDay).toContain("DTSTART;VALUE=DATE:20270228");
    expect(allDay).toContain("DTEND;VALUE=DATE:20270301");
  });

  it("fills the WhatsApp message from the planner's text, or the default", () => {
    const link = "https://eb.test/#/rsvp/t/c";
    expect(inviteMessage({ name: "Asha" }, "Anjali & Rahul", link, "2027-01-20")).toMatch(/^Dear Asha, you're warmly invited to celebrate with Anjali & Rahul\. .*https:\/\/eb\.test.* Please reply by 20 January\.$/);
    expect(inviteMessage({ name: "Asha" }, "A & R", link, "2027-01-20", "Hi {name}! Reply by {date}: {link}")).toBe(`Hi Asha! Reply by 20 January: ${link}`);
    expect(inviteMessage({ name: "Asha" }, "A & R", link, undefined, "Namaste {name}")).toBe(`Namaste Asha ${link}`);
  });
});
