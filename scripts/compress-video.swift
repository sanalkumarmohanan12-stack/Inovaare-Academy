// Makes a clip of the instructor small enough for the web, with the sound and size it came with.
// swift scripts/compress-video.swift in.mp4 out.mp4
import AVFoundation

let args = CommandLine.arguments
guard args.count == 3 else { fatalError("Usage: compress-video.swift in.mp4 out.mp4") }
let asset = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let out = URL(fileURLWithPath: args[2])
guard !FileManager.default.fileExists(atPath: out.path) else { fatalError("\(out.path) already exists") }

let video = try await asset.loadTracks(withMediaType: .video)[0]
let audio = try await asset.loadTracks(withMediaType: .audio)[0]
let size = try await video.load(.naturalSize)

let reader = try AVAssetReader(asset: asset)
let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true

let pictures = AVAssetReaderTrackOutput(track: video, outputSettings: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
])
let sound = AVAssetReaderTrackOutput(track: audio, outputSettings: nil)
let pictureInput = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: size.width,
  AVVideoHeightKey: size.height,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: 2_500_000,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
  ],
])
let soundInput = AVAssetWriterInput(
  mediaType: .audio, outputSettings: nil, sourceFormatHint: try await audio.load(.formatDescriptions)[0])

let pairs = [(pictures, pictureInput), (sound, soundInput)]
for (output, input) in pairs {
  reader.add(output)
  writer.add(input)
}
guard reader.startReading(), writer.startWriting() else { fatalError("Can't read or write the video") }
writer.startSession(atSourceTime: .zero)

await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
  let group = DispatchGroup()
  for (i, (output, input)) in pairs.enumerated() {
    group.enter()
    input.requestMediaDataWhenReady(on: DispatchQueue(label: "track\(i)")) {
      while input.isReadyForMoreMediaData {
        guard let sample = output.copyNextSampleBuffer(), input.append(sample) else {
          input.markAsFinished()
          group.leave()
          return
        }
      }
    }
  }
  group.notify(queue: .global()) { done.resume() }
}
await writer.finishWriting()
guard reader.status == .completed, writer.status == .completed else {
  fatalError("Failed: \(String(describing: reader.error ?? writer.error))")
}
