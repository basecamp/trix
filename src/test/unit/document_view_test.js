import { assert, eachFixture, test, testGroup } from "test/test_helper"

import Attachment from "trix/models/attachment"
import Block from "trix/models/block"
import Document from "trix/models/document"
import DocumentView from "trix/views/document_view"
import Text from "trix/models/text"

testGroup("DocumentView", () => {
  eachFixture((name, details) => {
    test(name, () => {
      assert.documentHTMLEqual(details.document, details.html)
    })
  })

  // Pasting the rendered HTML back into Trix parses it under DOMPurify's SAFE_FOR_XML
  // mode, which drops any attribute whose value contains "</style>".
  test("renders attachment JSON without angle brackets", () => {
    const content = "<style>p { color: red }</style><p>quoted mail</p>"
    const attachment = new Attachment({ content, contentType: "text/html" })
    const text = Text.textForAttachmentWithAttributes(attachment, { caption: "</style>" })
    const figure = DocumentView.render(new Document([ new Block(text) ])).querySelector("figure")

    const attachmentJSON = figure.getAttribute("data-trix-attachment")
    const attributesJSON = figure.getAttribute("data-trix-attributes")

    assert.notOk(/[<>]/.test(attachmentJSON), "raw angle brackets in attachment JSON")
    assert.notOk(/[<>]/.test(attributesJSON), "raw angle brackets in attributes JSON")
    assert.equal(JSON.parse(attachmentJSON).content, content)
    assert.equal(JSON.parse(attributesJSON).caption, "</style>")
  })

  // An application can keep quoted email in attachment content inside a <template> and
  // render it into a shadow root. Trix doesn't edit that markup, so the attribute allowlist
  // for editable text must not apply there: a table loses its layout and right-to-left text
  // its direction.
  test("renders attachment content inside a template with its presentational attributes", () => {
    const quoted = "<table border=\"1\" cellpadding=\"4\" bgcolor=\"#eee\"><tbody><tr>" +
      "<td colspan=\"2\" rowspan=\"1\" align=\"right\" valign=\"top\" dir=\"rtl\">quoted</td>" +
      "</tr></tbody></table><img src=\"https://example.com/logo.png\" alt=\"Logo\" title=\"Logo\">"
    const attachment = new Attachment({ content: `<div><template>${quoted}</template></div>`, contentType: "text/html" })
    const text = Text.textForAttachmentWithAttributes(attachment)
    const template = DocumentView.render(new Document([ new Block(text) ])).querySelector("figure template")

    assert.equal(template.innerHTML, quoted)
  })
})
