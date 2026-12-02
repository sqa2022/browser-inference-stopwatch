# Third-party materials

The setup script downloads the unmodified `mnist-12.onnx` digit classifier from a pinned ONNX Model Zoo release. The publisher supplies the weights separately and maintains the model license and credits. The two input drawings in `model.js` were created for this probe. [Model card, credits and license](https://huggingface.co/onnxmodelzoo/mnist-12) · [pinned file](https://huggingface.co/onnxmodelzoo/mnist-12/blob/1cd752f4a3d818fa215aa621c78b8a10a4a1a3a5/mnist-12.onnx)

SHA-256 of the 26,143-byte model file: `5c688690f8bacf667d4c2074af5ad0646ca328d7ab03eccf944a65b320171bdd`.

ONNX Runtime Web and Playwright Core are installed from npm at the versions in the lockfile. Their own packages include their licenses.
