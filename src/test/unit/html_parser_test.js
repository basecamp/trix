import {
  TEST_IMAGE_URL,
  assert,
  attachmentHTML,
  createCursorTarget,
  eachFixture,
  fixtures,
  getHTML,
  test,
  testGroup,
} from "test/test_helper"

import * as config from "trix/config"
import { OBJECT_REPLACEMENT_CHARACTER } from "trix/constants"
import HTMLParser from "trix/models/html_parser"
import { delay } from "../test_helpers/timing_helpers"

const cursorTargetLeft = createCursorTarget("left").outerHTML
const cursorTargetRight = createCursorTarget("right").outerHTML

testGroup("HTMLParser", () => {
  eachFixture((name, { html, document }) => {
    test(name, () => {
      const parsedDocument = HTMLParser.parse(html).getDocument()
      assert.documentHTMLEqual(parsedDocument.copyUsingObjectsFromDocument(document), html)
    })
  })

  eachFixture((name, { html, serializedHTML, document }) => {
    if (serializedHTML) {
      test(`${name} (serialized)`, () => {
        const parsedDocument = HTMLParser.parse(serializedHTML).getDocument()
        assert.documentHTMLEqual(parsedDocument.copyUsingObjectsFromDocument(document), html)
      })
    }
  })

  testGroup("nested line breaks", () => {
    const cases = {
      "<div>a<div>b</div>c</div>": "<div><!--block-->a<br>b<br>c</div>",
      "<div>a<div><div><div>b</div></div></div>c</div>": "<div><!--block-->a<br>b<br>c</div>",
      "<blockquote>a<div>b</div>c</blockquote>": "<blockquote><!--block-->a<br>b<br>c</blockquote>",
    }
    // TODO:
    // "<div><div>a</div><div>b</div>c</div>": "<div><!--block-->a<br>b<br>c</div>"
    // "<blockquote><div>a</div><div>b</div><div>c</div></blockquote>": "<blockquote><!--block-->a<br>b<br>c</blockquote>"
    // "<blockquote><div>a<br></div><div><br></div><div>b<br></div></blockquote>": "<blockquote><!--block-->a<br><br>b</blockquote>"

    for (const [ html, expectedHTML ] of Object.entries(cases)) {
      test(html, () => {
        assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
      })
    }
  })

  test("parses absolute image URLs", () => {
    const src = `${getOrigin()}/test_helpers/fixtures/logo.png`
    const pattern = new RegExp(`src="${src}"`)
    const html = `<img src="${src}">`

    const finalHTML = getHTML(HTMLParser.parse(html).getDocument())
    assert.ok(pattern.test(finalHTML), `${pattern} not found in ${JSON.stringify(finalHTML)}`)
  })

  test("parses relative image URLs", () => {
    const src = "/test_helpers/fixtures/logo.png"
    const pattern = new RegExp(`src="${src}"`)
    const html = `<img src="${src}">`

    const finalHTML = getHTML(HTMLParser.parse(html).getDocument())
    assert.ok(pattern.test(finalHTML), `${pattern} not found in ${JSON.stringify(finalHTML)}`)
  })

  test("parses unfamiliar html", () => {
    const html =
      "<meta charset=\"UTF-8\"><span style=\"font-style: italic\">abc</span><span>d</span><section style=\"margin:0\"><blink>123</blink><a href=\"http://example.com\">45<b>6</b></a>x<br />y</section><p style=\"margin:0\">9</p>"
    const expectedHTML =
      "<div><!--block--><em>abc</em>d</div><div><!--block-->123<a href=\"http://example.com\">45<strong>6</strong></a>x<br>y</div><div><!--block-->9</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ignores leading whitespace before <meta> tag", () => {
    const html = " \n <meta charset=\"UTF-8\"><pre>abc</pre>"
    const expectedHTML = "<pre><!--block-->abc</pre>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ignores content after </html>", () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:m="http://schemas.microsoft.com/office/2004/12/omml" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
      <meta http-equiv=Content-Type content="text/html; charset=utf-8">
      <meta name=ProgId content=Word.Document>
      </head>

      <body lang=EN-US link=blue vlink="#954F72" style='tab-interval:.5in'>
      <!--StartFragment--><span lang=EN style='font-size:12.0pt;font-family:
      "Arial",sans-serif;mso-fareast-font-family:"Times New Roman";mso-ansi-language:
      EN;mso-fareast-language:EN-US;mso-bidi-language:AR-SA'>abc</span><!--EndFragment-->
      </body>

      </html>
      TAxelFCg��K��`

    const expectedHTML = "<div><!--block-->abc</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses incorrectly nested list html", () => {
    const html = "<ul><li>a</li><ul><li>b</li><ol><li>1</li><li>2</li><ol></ul></ul>"
    const expectedHTML =
      "<ul><li><!--block-->a<ul><li><!--block-->b<ol><li><!--block-->1</li><li><!--block-->2</li></ol></li></ul></li></ul>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ignores whitespace between block elements", () => {
    const html = "<div>a</div> \n <div>b</div>     <article>c</article>  \n\n <section>d</section> "
    const expectedHTML =
      "<div><!--block-->a</div><div><!--block-->b</div><div><!--block-->c</div><div><!--block-->d</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ingores whitespace between nested block elements", () => {
    const html = "<ul> <li>a</li> \n  <li>b</li>  </ul><div>  <div> \n <blockquote>c</blockquote>\n </div>  \n</div>"
    const expectedHTML = "<ul><li><!--block-->a</li><li><!--block-->b</li></ul><blockquote><!--block-->c</blockquote>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ignores inline whitespace that can't be displayed", () => {
    const html = " a  \n b    <span>c\n</span><span>d  \ne </span> f <span style=\"white-space: pre\">  g\n\n h  </span>"
    const expectedHTML = "<div><!--block-->a b c d e f &nbsp; g<br><br>&nbsp;h &nbsp;</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses significant whitespace in empty inline elements", () => {
    const html = "a<span style='mso-spacerun:yes'> </span>b<span style='mso-spacerun:yes'>  </span>c"
    const expectedHTML = "<div><!--block-->a b c</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses block elements with leading breakable whitespace", () => {
    const html =
      "<blockquote> <span>a</span> <blockquote>\n <strong>b</strong> <pre> <span>c</span></pre></blockquote></blockquote>"
    const expectedHTML =
      "<blockquote><!--block-->a<blockquote><!--block--><strong>b</strong><pre><!--block--> c</pre></blockquote></blockquote>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses block elements with leading non-breaking whitespace", () => {
    const html = "<blockquote>&nbsp;<span>a</span></blockquote>"
    const expectedHTML = "<blockquote><!--block-->&nbsp;a</blockquote>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("converts newlines to spaces", () => {
    const html = "<div>a\nb \nc \n d \n\ne</div><pre>1\n2</pre>"
    const expectedHTML = "<div><!--block-->a b c d e</div><pre><!--block-->1\n2</pre>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses entire HTML document", () => {
    const html =
      "<html><head><style>.bold {font-weight: bold}</style></head><body><span class=\"bold\">abc</span></body></html>"
    const expectedHTML = "<div><!--block-->abc</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("keeps link hrefs allowed by the configured DOMPurify options", () => {
    withConfig("dompurify", { ALLOWED_URI_REGEXP: /^(?:https?|custom):/ }, () => {
      const html = "<a href=\"custom:value\">custom</a> <a href=\"other:value\">other</a>"
      const [ custom, , other ] = HTMLParser.parse(html).getDocument().getBlockAtIndex(0).text.getPieces()
      assert.equal(custom.getAttribute("href"), "custom:value")
      assert.notOk(other?.hasAttribute("href"))
    })
  })

  test("keeps link hrefs allowed by the DOMPurify options passed to parse", () => {
    const html = "<a href=\"custom:value\">custom</a> <a href=\"other:value\">other</a>"
    const purifyOptions = { ALLOWED_URI_REGEXP: /^custom:/ }
    const [ custom, , other ] = HTMLParser.parse(html, { purifyOptions }).getDocument().getBlockAtIndex(0).text.getPieces()
    assert.equal(custom.getAttribute("href"), "custom:value")
    assert.notOk(other?.hasAttribute("href"))
  })

  test("ignores options inherited from Object.prototype", () => {
    const inherited = {
      referenceElement: document.createElement("div"),
      purifyOptions: { FORBID_TAGS: [ "strong" ] },
    }
    let parser
    let parsedDocument

    withObjectPrototype(inherited, () => {
      parser = new HTMLParser("<div><strong>bold</strong></div>")
      parsedDocument = HTMLParser.parse("<div><strong>bold</strong></div>").getDocument()
    })

    assert.equal(parser.referenceElement, undefined)
    assert.equal(parser.purifyOptions, undefined)
    assert.documentHTMLEqual(parsedDocument, "<div><!--block--><strong>bold</strong></div>")
  })

  test("does not apply a parsed stylesheet to the host page", () => {
    const html = "<style>[data-trix-host-secret^=\"K\"] { --trix-host-styled: yes }</style><span>abc</span>"
    assert.notOk(hostPageStyledWhileParsing(html), "stylesheet matched a host page element")
  })

  test("does not apply a parsed stylesheet to the host page when parsing next to a reference element", () => {
    const html = "<style>[data-trix-host-secret^=\"K\"] { --trix-host-styled: yes }</style><span>abc</span>"
    const referenceElement = document.createElement("div")
    document.body.appendChild(referenceElement)
    try {
      assert.notOk(hostPageStyledWhileParsing(html, { referenceElement }), "stylesheet matched a host page element")
    } finally {
      referenceElement.remove()
    }
  })

  test("does not apply a stylesheet in the head of a pasted document to the host page", () => {
    const html = "<html><head><style>[data-trix-host-secret^=\"K\"] { --trix-host-styled: yes }</style></head><body><span>abc</span></body></html>"
    const options = { purifyOptions: { SAFE_FOR_XML: true } }
    assert.notOk(hostPageStyledWhileParsing(html, options), "stylesheet matched a host page element")
  })

  test("does not apply a parsed SVG stylesheet to the host page", () => {
    const html = "<svg><style>[data-trix-host-secret^=\"K\"] { --trix-host-styled: yes }</style></svg><span>abc</span>"
    assert.notOk(hostPageStyledWhileParsing(html), "stylesheet matched a host page element")
  })

  test("parses inline element following block element", () => {
    const html = "<blockquote>abc</blockquote><strong>123</strong>"
    const expectedHTML = "<blockquote><!--block-->abc</blockquote><div><!--block--><strong>123</strong></div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses text nodes following block elements", () => {
    const html = "<ul><li>a</li></ul>b<blockquote>c</blockquote>d"
    const expectedHTML =
      "<ul><li><!--block-->a</li></ul><div><!--block-->b</div><blockquote><!--block-->c</blockquote><div><!--block-->d</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses whitespace-only text nodes without a containing block element", () => {
    const html = "a <strong>b</strong> <em>c</em>"
    const expectedHTML = "<div><!--block-->a <strong>b</strong> <em>c</em></div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses spaces around cursor targets", () => {
    const html = `<div>a ${cursorTargetLeft}<span>b</span>${cursorTargetRight} c</div>`
    const expectedHTML = "<div><!--block-->a b c</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("parses spanned text elements that don't have a parser function", () => {
    assert.notOk(config.textAttributes.strike.parser)
    const html = "<del>a <strong>b</strong></del>"
    const expectedHTML = "<div><!--block--><del>a </del><strong><del>b</del></strong></div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("translates tables into plain text", () => {
    const html = "<table><tr><td>a</td><td>b</td></tr><tr><td>1</td><td><p>2</p></td></tr><table>"
    const expectedHTML = "<div><!--block-->a | b<br>1 | 2</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("allows customizing table separater", () => {
    withParserConfig({ tableCellSeparator: "*", tableRowSeparator: "-" }, () => {
      const html = "<table><tr><td>a</td><td>b</td></tr><tr><td>1</td><td><p>2</p></td></tr><table>"
      const expectedHTML = "<div><!--block-->a*b-1*2</div>"
      assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
    })
  })

  test("includes empty cells when translating tables into plain text", () => {
    const html = "<table><tr><td> </td><td></td></tr><tr><td>1</td><td><p>2</p></td></tr><table>"
    const expectedHTML = "<div><!--block-->&nbsp;|&nbsp;<br>1 | 2</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("allows removing empty table cells from translated tables", () => {
    withParserConfig({ removeBlankTableCells: true }, () => {
      const html = "<table><tr><td> </td><td>\n</td></tr><tr><td>1</td><td><p>2</p></td></tr><table>"
      const expectedHTML = "<div><!--block-->1 | 2</div>"
      assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
    })
  })

  test("translates block element margins to newlines", () => {
    const html =
      "<p style=\"margin: 0 0 1em 0\">a</p><p style=\"margin: 0\">b</p><article style=\"margin: 1em 0 0 0\">c</article>"
    const expectedHTML = "<div><!--block-->a<br><br></div><div><!--block-->b</div><div><!--block--><br>c</div>"
    const document = HTMLParser.parse(html).getDocument()
    assert.documentHTMLEqual(document, expectedHTML)
  })

  test("skips translating empty block element margins to newlines", () => {
    const html =
      "<p style=\"margin: 0 0 1em 0\">a</p><p style=\"margin: 0 0 1em 0\"><span></span></p><p style=\"margin: 0\">b</p>"
    const expectedHTML = "<div><!--block-->a<br><br></div><div><!--block--><br></div><div><!--block-->b</div>"
    const document = HTMLParser.parse(html).getDocument()
    assert.documentHTMLEqual(document, expectedHTML)
  })

  test("ignores text nodes in script elements", () => {
    const html = "<div>a<script>alert(\"b\")</script></div>"
    const expectedHTML = "<div><!--block-->a</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("ignores iframe elements", () => {
    const html = "<div>a<iframe src=\"data:text/html;base64,PHNjcmlwdD5hbGVydCgneHNzJyk7PC9zY3JpcHQ+\">b</iframe></div>"
    const expectedHTML = "<div><!--block-->a</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("sanitizes unsafe html", async () => {
    window.unsanitized = []
    HTMLParser.parse(`
      <img onload="window.unsanitized.push('img.onload');" src="${TEST_IMAGE_URL}">
      <img onerror="window.unsanitized.push('img.onerror');" src="data:image/gif;base64,TOTALLYBOGUS">
      <script>
        window.unsanitized.push('script tag');
      </script>`)

    await delay(20)
    assert.deepEqual(window.unsanitized, [])
    delete window.unsanitized
  })

  test("forbids href attributes with javascript: protocol", () => {
    const html =
      "<a href=\"javascript:alert()\">a</a> <a href=\" javascript: alert()\">b</a> <a href=\"JavaScript:alert()\">c</a>"
    const expectedHTML = "<div><!--block-->a b c</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("forbids javascript: protocol in attachment href", () => {
    const html = "<figure data-trix-attachment=\"{&quot;href&quot;:&quot;javascript:alert(1)&quot;,&quot;contentType&quot;:&quot;application/pdf&quot;,&quot;filename&quot;:&quot;report.pdf&quot;}\"></figure>"
    const finalHTML = getHTML(HTMLParser.parse(html).getDocument())
    assert.notOk(finalHTML.includes("href=\"javascript:"), "javascript: protocol found in href attribute: " + JSON.stringify(finalHTML))
  })

  test("forbids data:text/html protocol in attachment href", () => {
    const html = "<figure data-trix-attachment=\"{&quot;href&quot;:&quot;data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;&quot;,&quot;contentType&quot;:&quot;application/pdf&quot;,&quot;filename&quot;:&quot;report.pdf&quot;}\"></figure>"
    const finalHTML = getHTML(HTMLParser.parse(html).getDocument())
    assert.notOk(finalHTML.includes("href=\"data:text/html"), "data:text/html protocol found in href attribute: " + JSON.stringify(finalHTML))
  })

  test("ignores attachment elements with malformed JSON", () => {
    const html =
      "<div>a</div><div data-trix-attachment data-trix-attributes></div>" +
      "<div data-trix-attachment=\"\" data-trix-attributes=\"\"></div>" +
      "<div data-trix-attachment=\"{&quot;x:}\" data-trix-attributes=\"{&quot;x:}\"></div>" +
      "<div>b</div>"
    const expectedHTML = "<div><!--block-->a</div><div><!--block--><br></div><div><!--block-->b</div>"
    assert.documentHTMLEqual(HTMLParser.parse(html).getDocument(), expectedHTML)
  })

  test("does not read attachment attributes from behind a __proto__ key", () => {
    const json = "{\"contentType\":\"text/html\",\"__proto__\":{\"content\":\"<p>hidden</p>\",\"url\":\"https://example.com/hidden\"}}"
    const html = `<div data-trix-attachment='${json}'></div>`
    const [ attachment ] = HTMLParser.parse(html).getDocument().getAttachments()

    assert.notOk(attachment.getContent())
    assert.notOk(attachment.getURL())
  })

  test("parses attachments whose content contains markup when sanitizing for XML", () => {
    const attachment = JSON.stringify({ contentType: "text/html", content: "<style>p { color: red; }</style><p>a</p>" })
    const html = `<div data-trix-attachment='${attachment}'></div>`
    const document = HTMLParser.parse(html, { purifyOptions: { SAFE_FOR_XML: true } }).getDocument()

    assert.equal(document.getAttachmentPieces().length, 1)
  })

  test("parses attachment whose content closes a style tag when pasting", () => {
    const content = "<style>p { color: red }</style><p>quoted mail</p>"
    const html = attachmentHTML({ contentType: "text/html", content }, { caption: "</style>" })
    const document = HTMLParser.parse(html, { purifyOptions: { SAFE_FOR_XML: true } }).getDocument()
    const [ piece ] = document.getAttachmentPieces()

    assert.ok(piece, "attachment was dropped")
    assert.equal(piece.attachment.getContent(), content)
    assert.equal(piece.getCaption(), "</style>")
  })

  test("parses attachment whose content closes an html tag when pasting", () => {
    const content = "<html><body><p>quoted mail</p></body></html>"
    const html = `<div>before</div>${attachmentHTML({ contentType: "text/html", content })}<div>after</div>`
    const document = HTMLParser.parse(html, { purifyOptions: { SAFE_FOR_XML: true } }).getDocument()
    const [ attachment ] = document.getAttachments()

    assert.ok(attachment, "attachment was dropped")
    assert.equal(attachment.getContent(), content)
    assert.equal(document.toString(), `before\n${OBJECT_REPLACEMENT_CHARACTER}\nafter\n`)
  })

  test("parses attachment whose content nests an attachment closing a style tag when pasting", () => {
    const inner = attachmentHTML({ contentType: "text/html", content: "<style>p { color: red }</style><p>quoted</p>" })
    const content = `<p>reply</p>${inner}`
    const html = attachmentHTML({ contentType: "text/html", content })
    const document = HTMLParser.parse(html, { purifyOptions: { SAFE_FOR_XML: true } }).getDocument()
    const [ attachment ] = document.getAttachments()

    assert.ok(attachment, "attachment was dropped")
    assert.equal(attachment.getContent(), content)
  })

  test("parses attachment caption from large html string", () => {
    let { html } = fixtures["image attachment with edited caption"]

    for (let i = 1; i <= 30; i++) {
      html += fixtures["image attachment"].html
    }

    for (let n = 1; n <= 3; n++) {
      const attachmentPiece = HTMLParser.parse(html).getDocument().getAttachmentPieces()[0]
      assert.equal(attachmentPiece.getCaption(), "Example")
    }
  })

  test("parses foreground color when configured", () => {
    const attrConfig = { foregroundColor: { styleProperty: "color" } }

    withTextAttributeConfig(attrConfig, () => {
      const html = "<span style=\"color: rgb(60, 179, 113);\">green</span>"
      const expectedHTML = "<div><!--block--><span style=\"color: rgb(60, 179, 113);\">green</span></div>"
      const document = HTMLParser.parse(html).getDocument()
      assert.documentHTMLEqual(document, expectedHTML)
    })
  })

  test("parses background color when configured", () => {
    const attrConfig = { backgroundColor: { styleProperty: "backgroundColor" } }

    withTextAttributeConfig(attrConfig, () => {
      const html = "<span style=\"background-color: yellow;\">on yellow</span>"
      const expectedHTML = "<div><!--block--><span style=\"background-color: yellow;\">on yellow</span></div>"
      const document = HTMLParser.parse(html).getDocument()
      assert.documentHTMLEqual(document, expectedHTML)
    })
  })

  test("parses configured foreground color on formatted text", () => {
    const attrConfig = { foregroundColor: { styleProperty: "color" } }

    withTextAttributeConfig(attrConfig, () => {
      const html = "<strong style=\"color: rgb(60, 179, 113);\">GREEN</strong>"
      const expectedHTML = "<div><!--block--><strong style=\"color: rgb(60, 179, 113);\">GREEN</strong></div>"
      const document = HTMLParser.parse(html).getDocument()
      assert.documentHTMLEqual(document, expectedHTML)
    })
  })

  test("parses foreground color using configured parser function", () => {
    const attrConfig = {
      foregroundColor: {
        styleProperty: "color",
        parser(element) {
          const { color } = element.style
          if (color === "rgb(60, 179, 113)") {
            return color
          }
        },
      },
    }

    withTextAttributeConfig(attrConfig, () => {
      const html = "<span style=\"color: rgb(60, 179, 113);\">green</span><span style=\"color: yellow;\">not yellow</span>"
      const expectedHTML = "<div><!--block--><span style=\"color: rgb(60, 179, 113);\">green</span>not yellow</div>"
      const document = HTMLParser.parse(html).getDocument()
      assert.documentHTMLEqual(document, expectedHTML)
    })
  })
})

const withParserConfig = (attrConfig = {}, fn) => {
  withConfig("parser", attrConfig, fn)
}

const withTextAttributeConfig = (attrConfig = {}, fn) => {
  withConfig("textAttributes", attrConfig, fn)
}

const withObjectPrototype = (properties = {}, fn) => {
  const keys = Object.keys(properties)
  try {
    keys.forEach((key) => {
      Object.prototype[key] = properties[key]
    })
    fn()
  } finally {
    keys.forEach((key) => {
      delete Object.prototype[key]
    })
  }
}

const withConfig = (section, newConfig = {}, fn) => {
  const originalConfig = Object.assign({}, config[section])
  const copy = (section, properties) => {
    for (const [ key, value ] of Object.entries(properties)) {
      if (value) {
        config[section][key] = value
      } else {
        delete config[section][key]
      }
    }
  }

  try {
    copy(section, newConfig)
    fn()
  } finally {
    Object.keys(config[section]).forEach((key) => delete config[section][key])
    Object.assign(config[section], originalConfig)
  }
}

const getOrigin = () => {
  const { protocol, hostname, port } = window.location
  return `${protocol}//${hostname}${port ? `:${port}` : ""}`
}

const hostPageStyledWhileParsing = (html, options) => {
  const hostElement = document.createElement("div")
  hostElement.setAttribute("data-trix-host-secret", "K")
  document.body.appendChild(hostElement)

  const { getComputedStyle } = window
  let styleChecks = 0
  let styled = false
  window.getComputedStyle = (...args) => {
    styleChecks++
    styled ||= getComputedStyle(hostElement).getPropertyValue("--trix-host-styled").trim() === "yes"
    return getComputedStyle(...args)
  }

  try {
    HTMLParser.parse(html, options)
  } finally {
    window.getComputedStyle = getComputedStyle
    hostElement.remove()
  }

  assert.ok(styleChecks > 0, "the parser never computed a style, so the host page was never checked")
  return styled
}
