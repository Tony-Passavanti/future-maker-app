// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";

import {
  EditorLoadingSkeleton,
  MyGamesLoadingSkeleton,
} from "./AppRouteSkeletons";

describe("App route skeletons", () => {
  afterEach(cleanup);

  test("render loading landmarks for My Games and the editor", () => {
    render(
      <>
        <MyGamesLoadingSkeleton />
        <EditorLoadingSkeleton />
      </>,
    );

    expect(screen.getByTestId("my-games-loading")).toBeTruthy();
    expect(screen.getByTestId("editor-loading")).toBeTruthy();
  });
});
