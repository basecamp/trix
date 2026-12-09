import { assert, test, testGroup } from "test/test_helper"

import PointMapper from "trix/models/point_mapper"

testGroup("PointMapper", () => {
  test("createDOMRangeFromPoint returns undefined when caretPositionFromPoint finds no position", () => {
    const original = Object.getOwnPropertyDescriptor(Document.prototype, "caretPositionFromPoint")
    Object.defineProperty(Document.prototype, "caretPositionFromPoint", {
      configurable: true,
      writable: true,
      value: () => null,
    })

    try {
      const pointMapper = new PointMapper()
      assert.equal(pointMapper.createDOMRangeFromPoint({ x: -1, y: -1 }), undefined)
    } finally {
      if (original) {
        Object.defineProperty(Document.prototype, "caretPositionFromPoint", original)
      } else {
        delete Document.prototype.caretPositionFromPoint
      }
    }
  })
})
