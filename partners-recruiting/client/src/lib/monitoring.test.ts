import { describe, it, expect } from "vitest";
import { scrubSentryEvent } from "./monitoring";

describe("PR client/src/lib/monitoring — scrubSentryEvent", () => {
  it("request.url, request.query_string, message, exception value/filename, breadcrumbs data(url/to/from) 모두 마스킹", () => {
    const rawTok = "sec-tok-999";
    const rawQueryTok = "query-tok-888";

    const event = {
      transaction: `/my-consultation/${rawTok}`,
      extra: {
        pageUrl: `https://coway.com/plan/${rawTok}`,
        nested: { inner: `/confirm/${rawTok}` },
      },
      contexts: {
        custom: {
          path: `/r/${rawTok}`,
        },
      },
      request: {
        url: `https://coway.com/my-consultation/${rawTok}?token=${rawQueryTok}`,
        query_string: `token=${rawQueryTok}&other=ok`,
      },
      message: `Error occurred at /en/partner/p/${rawTok}`,
      exception: {
        values: [
          {
            value: `Uncaught exception in /plan/${rawTok}`,
            stacktrace: {
              frames: [
                { filename: `/confirm/${rawTok}` },
                { filename: `/normal/bundle.js` },
              ],
            },
          },
        ],
      },
      breadcrumbs: [
        {
          message: `Navigated to /partner/p/${rawTok}`,
          data: {
            url: `https://coway.com/r/${rawTok}`,
            to: `/api/agent/confirm/${rawTok}`,
            from: `/ko/plan/${rawTok}`,
            other: "keep-me",
          },
        },
      ],
    };

    const scrubbed = scrubSentryEvent(event);

    // transaction
    expect(scrubbed.transaction).toBe("/my-consultation/:token");
    expect(scrubbed.transaction).not.toContain(rawTok);

    // extra (maskTokenDeep)
    expect(scrubbed.extra.pageUrl).toBe("https://coway.com/plan/:token");
    expect(scrubbed.extra.nested.inner).toBe("/confirm/:token");

    // contexts (maskTokenDeep)
    expect(scrubbed.contexts.custom.path).toBe("/r/:token");

    // request
    expect(scrubbed.request.url).toBe("https://coway.com/my-consultation/:token?token=:token");
    expect(scrubbed.request.url).not.toContain(rawTok);
    expect(scrubbed.request.url).not.toContain(rawQueryTok);
    expect(scrubbed.request.query_string).toBe("token=:token&other=ok");

    // message
    expect(scrubbed.message).toBe("Error occurred at /en/partner/p/:token");
    expect(scrubbed.message).not.toContain(rawTok);

    // exception values
    expect(scrubbed.exception.values[0].value).toBe("Uncaught exception in /plan/:token");
    expect(scrubbed.exception.values[0].stacktrace.frames[0].filename).toBe("/confirm/:token");
    expect(scrubbed.exception.values[0].stacktrace.frames[1].filename).toBe("/normal/bundle.js");

    // breadcrumbs
    expect(scrubbed.breadcrumbs[0].message).toBe("Navigated to /partner/p/:token");
    expect(scrubbed.breadcrumbs[0].message).not.toContain(rawTok);
    const bData = scrubbed.breadcrumbs[0].data;
    expect(bData.url).toBe("https://coway.com/r/:token");
    expect(bData.to).toBe("/api/agent/confirm/:token");
    expect(bData.from).toBe("/ko/plan/:token");
    expect(bData.other).toBe("keep-me");
    expect(JSON.stringify(scrubbed)).not.toContain(rawTok);
    expect(JSON.stringify(scrubbed)).not.toContain(rawQueryTok);
  });

  it("null/undefined/빈 객체 안전 처리", () => {
    expect(scrubSentryEvent(null)).toBeNull();
    expect(scrubSentryEvent(undefined)).toBeUndefined();
    expect(scrubSentryEvent({})).toEqual({});
  });
});
