import BasicObject from "trix/core/basic_object"

import {
  callDocumentMethodOn,
  escapeAngleBracketsInJSON,
  getDocumentProperty,
  nodeIsAttachmentElement,
  removeNode,
  tagName,
  walkTree,
} from "trix/core/helpers"
import DOMPurify from "dompurify"
import * as config from "trix/config"

const ALLOWED_ATTRIBUTE_PATTERN = /^data-trix-/
const EVENT_HANDLER_ATTRIBUTE_PATTERN = /^on/i

// Configuring the shared DOMPurify instance would replace the configuration an application
// set on it, so attributes are validated with an instance of their own. It produces no HTML,
// so it needs no Trusted Types policy, and a second "dompurify" policy would violate a CSP
// that allows only one.
const attributePurifier = DOMPurify()

const configureAttributePurifier = (purifyOptions) => {
  attributePurifier.setConfig(Object.assign({}, config.dompurify, purifyOptions, { TRUSTED_TYPES_POLICY: null }))
}

DOMPurify.addHook("uponSanitizeAttribute", function (node, data) {
  if (data.attrName === "data-trix-serialized-attributes") {
    data.keepAttr = false
    return
  }

  // SAFE_FOR_XML drops an attribute whose value carries a raw-text closing sequence before
  // forceKeepAttr is honored. sanitizeElement escapes those brackets in the JSON attachment
  // attributes first, so only a value that isn't JSON is left for SAFE_FOR_XML to remove.
  if (ALLOWED_ATTRIBUTE_PATTERN.test(data.attrName)) {
    data.forceKeepAttr = true
  }
})

const JSON_ATTRIBUTES = "data-trix-attachment data-trix-attributes".split(" ")
const DEFAULT_ALLOWED_ATTRIBUTES = "style href src width height language class".split(" ")
const DEFAULT_FORBIDDEN_PROTOCOLS = "javascript:".split(" ")
// Trix never edits template content. An application renders it as it is, such as quoted
// email in a shadow root, so inside a template Trix also keeps the attributes HTML email
// uses for layout. The list holds only presentational attributes: none of them submits,
// clicks, holds a URL, or names another element by id.
const TEMPLATE_PRESENTATIONAL_ATTRIBUTES = ("align alt bgcolor border " +
  "cellpadding cellspacing clear color colspan dir face lang noshade nowrap rowspan scope size " +
  "span start summary title valign").split(" ")
// A <style> element in sanitized content applies its rules to the whole document, so
// attachment content carrying one can exfiltrate data from the page it renders in through
// attribute-selector CSS. It's forbidden like <script>.
export const DEFAULT_FORBIDDEN_ELEMENTS = "script iframe form noscript style".split(" ")

export default class HTMLSanitizer extends BasicObject {
  static setHTML(element, html, options) {
    const sanitizedElement = new this(html, options).sanitize()
    const sanitizedHtml = sanitizedElement.getHTML ? sanitizedElement.getHTML() : sanitizedElement.outerHTML
    element.innerHTML = sanitizedHtml
  }

  static createAttributeValidator() {
    configureAttributePurifier()

    return (element, name, value) => {
      if (EVENT_HANDLER_ATTRIBUTE_PATTERN.test(name)) {
        return false
      } else {
        return attributePurifier.isValidAttribute(tagName(element), name, value)
      }
    }
  }

  static isValidHref(value, purifyOptions) {
    configureAttributePurifier(purifyOptions)
    return attributePurifier.isValidAttribute("a", "href", value)
  }

  static sanitize(html, options) {
    const sanitizer = new this(html, options)
    sanitizer.sanitize()
    return sanitizer
  }

  constructor(html, options = {}) {
    super(...arguments)
    const { allowedAttributes, forbiddenProtocols, forbiddenElements, purifyOptions } = Object.assign(Object.create(null), options)
    this.allowedAttributes = allowedAttributes || DEFAULT_ALLOWED_ATTRIBUTES
    this.templateAllowedAttributes = this.allowedAttributes.concat(TEMPLATE_PRESENTATIONAL_ATTRIBUTES)
    this.forbiddenProtocols = forbiddenProtocols || DEFAULT_FORBIDDEN_PROTOCOLS
    this.forbiddenElements = forbiddenElements || DEFAULT_FORBIDDEN_ELEMENTS
    this.purifyOptions = purifyOptions || {}
    this.body = createBodyElementForHTML(html)
  }

  sanitize() {
    this.sanitizeElements()
    this.normalizeListElementNesting()
    const purifyConfig = Object.assign({}, config.dompurify, this.purifyOptions)
    try {
      DOMPurify.setConfig(purifyConfig)
      this.body = DOMPurify.sanitize(this.body)
    } finally {
      DOMPurify.clearConfig()
    }

    return this.body
  }

  getHTML() {
    return this.body.innerHTML
  }

  getBody() {
    return this.body
  }

  // Private

  sanitizeElements() {
    const nodesToRemove = []

    this.sanitizeTree(this.body, nodesToRemove)
    nodesToRemove.forEach((node) => removeNode(node))

    return this.body
  }

  // A TreeWalker does not descend into a <template>'s content: that content lives in a
  // separate DocumentFragment rather than as child nodes of the element. Since both the
  // forbidden-element list and the attribute allowlist ride this one traversal, anything
  // inside a template would otherwise be left unsanitized by Trix. Recurse into the
  // fragment, the same way DOMPurify handles this structure in _sanitizeShadowDOM.
  sanitizeTree(root, nodesToRemove, allowedAttributes = this.allowedAttributes) {
    const walker = walkTree(root)

    while (walker.nextNode()) {
      const node = walker.currentNode
      switch (node.nodeType) {
        case Node.ELEMENT_NODE:
          if (this.elementIsRemovable(node)) {
            nodesToRemove.push(node)
          } else {
            this.sanitizeElement(node, allowedAttributes)
            if (node.content instanceof DocumentFragment) {
              this.sanitizeTree(node.content, nodesToRemove, this.templateAllowedAttributes)
            }
          }
          break
        case Node.COMMENT_NODE:
          nodesToRemove.push(node)
          break
      }
    }
  }

  sanitizeElement(element, allowedAttributes = this.allowedAttributes) {
    if (element.hasAttribute("href")) {
      if (this.forbiddenProtocols.includes(element.protocol)) {
        element.removeAttribute("href")
      }
    }

    Array.from(element.attributes).forEach(({ name }) => {
      if (!allowedAttributes.includes(name) && name.indexOf("data-trix") !== 0) {
        element.removeAttribute(name)
      }
    })

    // HTML from older Trix versions, server-side renderers and stored content carries the
    // JSON with literal angle brackets, and SAFE_FOR_XML drops any attribute whose value
    // contains "</style>" or another raw-text closing sequence. Escaping the brackets before
    // DOMPurify sees the value leaves it nothing to drop, and JSON.parse reads the same value
    // back. A value that doesn't parse is left for SAFE_FOR_XML to remove: HTMLParser ignores
    // it either way, and rewriting it could only turn it into something that parses.
    JSON_ATTRIBUTES.forEach((name) => {
      const value = element.getAttribute(name)
      if (value && parsesAsJSON(value)) {
        element.setAttribute(name, escapeAngleBracketsInJSON(value))
      }
    })

    return element
  }

  normalizeListElementNesting() {
    Array.from(this.body.querySelectorAll("ul,ol")).forEach((listElement) => {
      const previousElement = listElement.previousElementSibling
      if (previousElement) {
        if (tagName(previousElement) === "li") {
          previousElement.appendChild(listElement)
        }
      }
    })

    return this.body
  }

  elementIsRemovable(element) {
    if (element?.nodeType !== Node.ELEMENT_NODE) return
    return this.elementIsForbidden(element) || this.elementIsntSerializable(element)
  }

  elementIsForbidden(element) {
    return this.forbiddenElements.includes(tagName(element))
  }

  elementIsntSerializable(element) {
    return element.getAttribute("data-trix-serialize") === "false" && !nodeIsAttachmentElement(element)
  }
}

const parsesAsJSON = (string) => {
  try {
    JSON.parse(string)
    return true
  } catch (error) {
    return false
  }
}

const CLOSING_HTML_TAG_PATTERN = /<\/html(?=[\t\n\f\r />])/gi

// Windows browsers can paste clipboard bytes after the closing </html> tag, and the HTML
// parser would append them to the body as text.
const removeContentAfterClosingHTMLTag = function(html) {
  const offset = html.search(CLOSING_HTML_TAG_PATTERN) < 0 ? -1 : offsetOfClosingHTMLTag(html)
  return offset < 0 ? html : html.slice(0, offset)
}

// The browser's own tokenizer decides which "</html>" is the closing tag: each one is
// swapped for a marker start tag and the string parsed, and the first marker that comes out
// as an element was a real tag rather than text inside an attribute value, a comment or a
// style element. The marker's name carries a token chosen per call, so no element in the
// input can pass for one, and its offset is an unquoted attribute value, so that wherever
// the marker lands it carries nothing that would change the tokenizer's state there.
const offsetOfClosingHTMLTag = function(html) {
  const marker = `trix-closing-html-tag-${Math.random().toString(36).slice(2)}`
  const doc = createInertHTMLDocument()
  getDocumentProperty("documentElement", doc).innerHTML = html.replace(CLOSING_HTML_TAG_PATTERN, (tag, offset) => `<${marker} data-offset=${offset}`)

  const markers = callDocumentMethodOn(doc, "querySelectorAll", marker)
  const offsets = Array.from(markers, (element) => parseInt(element.getAttribute("data-offset"), 10))
  return offsets.length ? offsets.reduce((lowest, offset) => Math.min(lowest, offset)) : -1
}

const createBodyElementForHTML = function(html = "") {
  const doc = createInertHTMLDocument()
  getDocumentProperty("documentElement", doc).innerHTML = removeContentAfterClosingHTMLTag(html)

  const body = getDocumentProperty("body", doc)
  Array.from(getDocumentProperty("head", doc).querySelectorAll("style")).forEach((element) => {
    body.appendChild(element)
  })

  return body
}

const createInertHTMLDocument = () => getDocumentProperty("implementation").createHTMLDocument("")
