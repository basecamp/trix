import Piece from "trix/models/piece"
import HTMLSanitizer from "trix/models/html_sanitizer"

import { normalizeNewlines } from "trix/core/helpers"

export default class StringPiece extends Piece {
  static fromJSON(pieceJSON, purifyOptions) {
    const attributes = { ...pieceJSON.attributes }
    if (attributes.href && !HTMLSanitizer.isValidHref(attributes.href, purifyOptions)) {
      delete attributes.href
    }
    return new this(pieceJSON.string, attributes)
  }

  constructor(string) {
    super(...arguments)
    this.string = normalizeNewlines(string)
    this.length = this.string.length
  }

  getValue() {
    return this.string
  }

  toString() {
    return this.string.toString()
  }

  isBlockBreak() {
    return this.toString() === "\n" && this.getAttribute("blockBreak") === true
  }

  toJSON() {
    const result = super.toJSON(...arguments)
    result.string = this.string
    return result
  }

  // Splittable

  canBeConsolidatedWith(piece) {
    return piece && this.hasSameConstructorAs(piece) && this.hasSameAttributesAsPiece(piece)
  }

  consolidateWith(piece) {
    return new this.constructor(this.toString() + piece.toString(), this.attributes)
  }

  splitAtOffset(offset) {
    let left, right
    if (offset === 0) {
      left = null
      right = this
    } else if (offset === this.length) {
      left = this
      right = null
    } else {
      left = new this.constructor(this.string.slice(0, offset), this.attributes)
      right = new this.constructor(this.string.slice(offset), this.attributes)
    }
    return [ left, right ]
  }

  toConsole() {
    let { string } = this
    if (string.length > 15) {
      string = string.slice(0, 14) + "…"
    }
    return JSON.stringify(string.toString())
  }
}

Piece.registerType("string", StringPiece)
