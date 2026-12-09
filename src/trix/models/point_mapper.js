/* eslint-disable
    id-length,
    no-empty,
*/
import { callDocumentMethod, getDOMRange, getDocumentProperty, setDOMRange } from "trix/core/helpers"

export default class PointMapper {
  createDOMRangeFromPoint({ x, y }) {
    let domRange
    if (getDocumentProperty("caretPositionFromPoint")) {
      const caretPosition = callDocumentMethod("caretPositionFromPoint", x, y)
      if (!caretPosition) return

      const { offsetNode, offset } = caretPosition
      domRange = callDocumentMethod("createRange")
      domRange.setStart(offsetNode, offset)
      return domRange
    } else if (getDocumentProperty("caretRangeFromPoint")) {
      return callDocumentMethod("caretRangeFromPoint", x, y)
    } else if (getDocumentProperty("body").createTextRange) {
      const originalDOMRange = getDOMRange()
      try {
        // IE 11 throws "Unspecified error" when using moveToPoint
        // during a drag-and-drop operation.
        const textRange = getDocumentProperty("body").createTextRange()
        textRange.moveToPoint(x, y)
        textRange.select()
      } catch (error) {}
      domRange = getDOMRange()
      setDOMRange(originalDOMRange)
      return domRange
    }
  }

  getClientRectsForDOMRange(domRange) {
    const array = Array.from(domRange.getClientRects())
    const start = array[0]
    const end = array[array.length - 1]

    return [ start, end ]
  }
}
