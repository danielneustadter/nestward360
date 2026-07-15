import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { InjectRepository } from '@nestjs/typeorm';
import { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { JwtUser } from '../auth/jwt-auth.guard';
import { CircleMember } from '../entities';
import { RealtimeService } from './realtime.service';

@WebSocketGateway({ cors: { origin: '*' } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  constructor(
    private readonly jwt: JwtService,
    private readonly realtime: RealtimeService,
    @InjectRepository(CircleMember)
    private readonly members: Repository<CircleMember>,
  ) {}

  afterInit(server: Server) {
    this.realtime.setServer(server);
  }

  async handleConnection(socket: Socket) {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) throw new Error('no token');
      const payload = await this.jwt.verifyAsync<JwtUser>(token);
      socket.data.userId = payload.sub;
      await this.joinRooms(socket);
    } catch {
      socket.disconnect(true);
    }
  }

  /** Re-sync rooms after the client joins/leaves a circle. */
  @SubscribeMessage('rooms:sync')
  async syncRooms(socket: Socket) {
    if (socket.data.userId) await this.joinRooms(socket);
  }

  private async joinRooms(socket: Socket) {
    const userId = socket.data.userId as string;
    const memberships = await this.members.findBy({ userId });
    for (const room of [...socket.rooms]) {
      if (room.startsWith('circle:')) socket.leave(room);
    }
    socket.join(`user:${userId}`);
    for (const m of memberships) socket.join(`circle:${m.circleId}`);
  }
}
