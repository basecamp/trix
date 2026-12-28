// Explicitly require this file (not included in the main
// Trix bundle) to install the following global helpers.

window.getEditorElement = () => document.querySelector("trix-editor")

window.getToolbarElement = () => getEditorElement().toolbarElement

window.getEditorController = () => getEditorElement().editorController

window.getEditor = () => getEditorController().editor

window.getComposition = () => getEditorController().composition

window.getDocument = () => getComposition().document

window.getSelectionManager = () => getEditorController().selectionManager
